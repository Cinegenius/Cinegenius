#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import Darwin

@_silgen_name("flock") private func workplaceWorkReportFlock(_ descriptor:Int32,_ operation:Int32)->Int32

enum WorkplaceGenieWorkReportError:Error,Equatable,Sendable {case invalid,conflict,wrongProject,writeFailed}

/// Private, project-scoped working reports. Saving a review is never publication.
actor WorkplaceGenieWorkReportStore {
    private struct Envelope:Codable {var version=1;let projectID:UUID?;let report:WorkplaceGenieWorkReport}
    private let authorization:WorkplaceStorageAuthorization?
    private let directory:URL
    private let projectID:UUID?
    private let fm=FileManager.default
    static let maximumBytes=4*1024*1024
    init(directory:URL,projectID:UUID?,authorization:WorkplaceStorageAuthorization?=nil) {self.directory=directory;self.projectID=projectID;self.authorization=authorization}
    static func scoped(projectID:UUID?)->WorkplaceGenieWorkReportStore {
        if let projectID,let ticket=WorkplaceStorageOperation.ticket,let root=try? ticket.authorization.activeProjectRoot(projectID){
            return .init(directory:root.appendingPathComponent("GenieWork",isDirectory:true),projectID:projectID,authorization:ticket.authorization)
        }
        let base=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0]
            .appendingPathComponent("CineGeniusDesignPreview/GenieWork",isDirectory:true)
            .appendingPathComponent(projectID?.uuidString ?? "legacy",isDirectory:true)
        return .init(directory:base,projectID:projectID)
    }
    func loadReports() throws -> [WorkplaceGenieWorkReport] {
        return try LocalWorkDeletionFence.withAccess(at:directory) {

        try authorization?.check();try location();try Task.checkCancellation()
        guard exists(directory) else{return []}
        try safe(directory,isDirectory:true)
        let paths=try fm.contentsOfDirectory(at:directory,includingPropertiesForKeys:nil).filter{$0.pathExtension == "json"}
        guard paths.count<=200 else{throw WorkplaceGenieWorkReportError.invalid}
        return try paths.map {path in
            guard let id=UUID(uuidString:path.deletingPathExtension().lastPathComponent),path.lastPathComponent == id.uuidString+".json" else{throw WorkplaceGenieWorkReportError.invalid}
            return try read(id)
        }.sorted{$0.updatedAt > $1.updatedAt}
    
        }
    }
    func insert(result:WorkplaceGenieWorkResult,request:WorkplaceGenieWorkRequest,now:Date=Date()) throws -> WorkplaceGenieWorkReport {
        guard request.projectID == projectID,result.projectID == projectID else{throw WorkplaceGenieWorkReportError.wrongProject}
        try WorkplaceGenieWorkContract.validate(result,for:request)
        let inputs=request.documents.map {doc -> WorkplaceGenieWorkDocument in var v=doc;v.pages=nil;return v}
        var cited=Set((result.sections.flatMap(\.items)+result.unknowns).flatMap(\.factIDs)+result.planRows.flatMap(\.factIDs))
        if let proposal=result.templateProposal{cited.formUnion(proposal.formFields.flatMap(\.factIDs));cited.formUnion(proposal.tableRows.flatMap(\.cells).flatMap(\.factIDs))}
        let facts=request.facts.filter{cited.contains($0.id)}
        let report=WorkplaceGenieWorkReport(id:result.requestID,projectID:projectID,revision:0,createdAt:now,updatedAt:now,inputDocuments:inputs,result:result,inputFacts:facts)
        return try locked {
            let path=file(report.id)
            if exists(path) {let old=try read(report.id);guard old.result == result,old.inputDocuments == inputs,old.inputFacts == nil || old.inputFacts == facts else{throw WorkplaceGenieWorkReportError.conflict};return old}
            guard try loadReports().count<200 else{throw WorkplaceGenieWorkReportError.invalid}
            try write(report);return report
        }
    }
    func save(_ value:WorkplaceGenieWorkReport,expectedRevision:Int,now:Date=Date()) throws -> WorkplaceGenieWorkReport {
        try locked {
            let old=try read(value.id)
            guard old.revision == expectedRevision,value.revision == expectedRevision,expectedRevision<Int.max else{throw WorkplaceGenieWorkReportError.conflict}
            guard old.projectID == value.projectID,old.inputDocuments == value.inputDocuments,old.inputFacts == value.inputFacts,old.createdAt == value.createdAt,
                  old.result.schemaVersion == value.result.schemaVersion,old.result.requestID == value.result.requestID,
                  old.result.kind == value.result.kind,old.result.projectID == value.result.projectID,
                  old.result.status == value.result.status,old.result.coverage == value.result.coverage,
                  old.result.templateProposal == value.result.templateProposal,
                  old.derivedDocumentID == nil || old.derivedDocumentID == value.derivedDocumentID,
                  old.result.sections.map(\.id) == value.result.sections.map(\.id) else{throw WorkplaceGenieWorkReportError.invalid}
            func unchecked(_ facts:[WorkplaceKnowledgeFact]?)->[WorkplaceKnowledgeFact]? {facts?.map{var value=$0;value.review = .pending;return value}}
            guard unchecked(old.result.extractedFacts) == unchecked(value.result.extractedFacts) else{throw WorkplaceGenieWorkReportError.invalid}
            let oldItems=Dictionary(uniqueKeysWithValues:(old.result.sections.flatMap(\.items)+old.result.unknowns).map{($0.id,$0)})
            for item in value.result.sections.flatMap(\.items)+value.result.unknowns {
                if let previous=oldItems[item.id] {
                    guard item.factIDs == previous.factIDs,item.sources == previous.sources,
                          item.statement == previous.statement || (item.statement == .userEntered && !item.sources.isEmpty) else{throw WorkplaceGenieWorkReportError.invalid}
                } else {
                    guard item.statement == .open,item.sources.isEmpty,item.factIDs.isEmpty,item.review == .pending else{throw WorkplaceGenieWorkReportError.invalid}
                }
            }
            let oldRows=Dictionary(uniqueKeysWithValues:old.result.planRows.map{($0.id,$0)})
            guard value.result.planRows.count == oldRows.count else{throw WorkplaceGenieWorkReportError.invalid}
            for row in value.result.planRows {
                guard let previous=oldRows[row.id],row.sceneIDs == previous.sceneIDs,row.sources == previous.sources,row.factIDs == previous.factIDs,
                      row.statement == previous.statement || row.statement == .planningAssumption else{throw WorkplaceGenieWorkReportError.invalid}
                let changed=row.dayKey != previous.dayKey || row.dateISO != previous.dateISO || row.unit != previous.unit || row.order != previous.order || row.start != previous.start || row.end != previous.end || row.durationMinutes != previous.durationMinutes
                guard !changed || row.statement == .planningAssumption else{throw WorkplaceGenieWorkReportError.invalid}
            }
            var next=value;next.revision += 1;next.updatedAt=now
            try write(next);return next
        }
    }
    private func write(_ report:WorkplaceGenieWorkReport) throws {
        try validate(report);try Task.checkCancellation()
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys]
        let data=try encoder.encode(Envelope(projectID:projectID,report:report))
        guard data.count<=Self.maximumBytes else{throw WorkplaceGenieWorkReportError.invalid}
        let target=file(report.id)
        if exists(target){try safe(target,isDirectory:false)}
        let temporary=directory.appendingPathComponent("pending-"+UUID().uuidString)
        do {
            try data.write(to:temporary,options:.withoutOverwriting);try protect(temporary,isDirectory:false)
            try Task.checkCancellation()
            guard temporary.path.withCString({source in target.path.withCString{Darwin.rename(source,$0)}}) == 0 else{throw WorkplaceGenieWorkReportError.writeFailed}
        }catch{try? fm.removeItem(at:temporary);throw error}
    }
    private func read(_ id:UUID) throws -> WorkplaceGenieWorkReport {
        let path=file(id);try safe(path,isDirectory:false)
        guard let size=try path.resourceValues(forKeys:[.fileSizeKey]).fileSize,(1...Self.maximumBytes).contains(size) else{throw WorkplaceGenieWorkReportError.invalid}
        let value=try JSONDecoder().decode(Envelope.self,from:Data(contentsOf:path))
        guard value.version == 1,value.projectID == projectID,value.report.id == id else{throw WorkplaceGenieWorkReportError.wrongProject}
        try validate(value.report);return value.report
    }
    private func validate(_ report:WorkplaceGenieWorkReport) throws {
        let result=report.result
        guard report.projectID == projectID,result.projectID == projectID else{throw WorkplaceGenieWorkReportError.wrongProject}
        guard report.id == result.requestID,report.revision>=0,report.createdAt.timeIntervalSince1970.isFinite,
              report.updatedAt.timeIntervalSince1970.isFinite,report.updatedAt>=report.createdAt,result.schemaVersion == 1,
              result.release == .draft,result.sections.count<=11,result.planRows.count<=2_000,result.unknowns.count<=2_000,
              Set(result.sections.map(\.id)).count == result.sections.count,report.inputDocuments.count<=100,
              Set(report.inputDocuments.map(\.documentID)).count == report.inputDocuments.count,
              report.inputDocuments.allSatisfy({$0.pages == nil && $0.documentRevision>=0 && WorkplaceGenieWorkContract.validSHA($0.sourceSHA256) && WorkplaceGenieWorkContract.validSHA($0.contentFingerprint)}) else{throw WorkplaceGenieWorkReportError.invalid}
        let docs=Dictionary(uniqueKeysWithValues:report.inputDocuments.map{($0.documentID,$0)})
        if let proposal=result.templateProposal {
            var proposed=try WorkplaceProductionTemplate.make(kind:proposal.kind)
            var links:[WorkplaceGenieWorkTemplateRowLink]=[]
            for field in proposal.formFields{proposed.formValues[field.fieldID]=field.value}
            for table in proposed.definition.tables{proposed.tables[table.id]=[]}
            for row in proposal.tableRows {
                let local=WorkplaceProductionTemplateRow(values:Dictionary(row.cells.map{($0.fieldID,$0.value)},uniquingKeysWith:{a,_ in a}))
                proposed.tables[row.tableID,default:[]].append(local);links.append(.init(localRowID:local.id,proposalRowID:row.id))
                for cell in row.cells{try refs(cell.sources,documents:docs)}
            }
            for field in proposal.formFields{try refs(field.sources,documents:docs)}
            proposed.genieOrigin = .init(reportID:report.id,reportRevision:report.revision,proposal:proposal,rowLinks:links)
            _ = try proposed.validated()
        }
        let originals=report.inputFacts ?? []
        guard originals.count<=WorkplaceGenieWorkContract.maximumFacts,Set(originals.map(\.id)).count == originals.count else{throw WorkplaceGenieWorkReportError.invalid}
        for fact in originals {
            guard fact.text.utf16.count<=8_000,!fact.text.contains("\0"),fact.sources.count<=1_000 else{throw WorkplaceGenieWorkReportError.invalid}
            try refs(fact.sources,documents:docs)
        }
        let extracted=result.extractedFacts ?? []
        guard extracted.count<=500,Set(extracted.map(\.id)).count == extracted.count else{throw WorkplaceGenieWorkReportError.invalid}
        for fact in extracted {
            guard fact.kind == .person || fact.kind == .time,fact.statement == .sourceExplicit,fact.release == .draft,
                  fact.text.utf16.count<=8_000,!fact.text.contains("\0"),
                  fact.personOccurrenceIDs.count == 1,!fact.sources.isEmpty,fact.sources.count<=5 else{throw WorkplaceGenieWorkReportError.invalid}
            try refs(fact.sources,documents:docs)
        }
        var ids=Set<String>()
        for item in result.sections.flatMap(\.items)+result.unknowns {
            guard !item.id.isEmpty,item.id.count<=200,ids.insert(item.id).inserted,item.title.utf16.count<=500,
                  item.text.utf16.count<=8_000,!item.text.contains("\0"),!item.title.contains("\0"),item.release == .draft,
                  item.sources.count<=10_000 else{throw WorkplaceGenieWorkReportError.invalid}
            try refs(item.sources,documents:docs)
        }
        for row in result.planRows {
            guard !row.id.isEmpty,ids.insert(row.id).inserted,row.release == .draft,row.dateISO.map(WorkplaceKnowledgeDate.isISO) ?? true,
                  row.order.map({(0...10_000).contains($0)}) ?? true,row.durationMinutes.map({(1...10_080).contains($0)}) ?? true,
                  [row.dayKey,row.unit,row.start,row.end].compactMap({$0}).allSatisfy({$0.count<=200 && !$0.contains("\0")}) else{throw WorkplaceGenieWorkReportError.invalid}
            try refs(row.sources,documents:docs)
        }
    }
    private func refs(_ refs:[WorkplaceGenieWorkSourceRef],documents:[UUID:WorkplaceGenieWorkDocument]) throws {
        for ref in refs {
            guard let doc=documents[ref.documentID],ref.sourceSHA256 == doc.sourceSHA256,ref.documentRevision == doc.documentRevision,
                  ref.sourceVersion == doc.sourceVersion,ref.page.map({(1...500).contains($0)}) ?? true,
                  ref.quote.map({$0.utf16.count<=1_200 && !$0.contains("\0")}) ?? true else{throw WorkplaceGenieWorkReportError.invalid}
        }
    }
    private func locked<T>(_ operation:() throws -> T) throws -> T {
        return try WorkplaceScopedStoreAccess.withWriteAccess(at:directory,projectID:projectID) {

        try authorization?.check();try location()
        if !exists(directory){try fm.createDirectory(at:directory,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])}
        try safe(directory,isDirectory:true);try protect(directory,isDirectory:true)
        let path=directory.appendingPathComponent("reports.lock"),fd=Darwin.open(path.path,O_CREAT|O_RDWR|O_NOFOLLOW,S_IRUSR|S_IWUSR)
        guard fd>=0 else{throw WorkplaceGenieWorkReportError.writeFailed};defer{Darwin.close(fd)}
        var info=stat()
        guard Darwin.fstat(fd,&info) == 0,(info.st_mode&S_IFMT) == S_IFREG,info.st_nlink == 1,workplaceWorkReportFlock(fd,LOCK_EX) == 0 else{throw WorkplaceGenieWorkReportError.writeFailed}
        defer{_ = workplaceWorkReportFlock(fd,LOCK_UN)}
        try protect(path,isDirectory:false);return try operation()
    
        }
    }
    private func file(_ id:UUID)->URL{directory.appendingPathComponent(id.uuidString+".json")}
    private func location() throws {guard directory.isFileURL,directory.path == directory.standardizedFileURL.path,directory.resolvingSymlinksInPath().path == directory.path else{throw WorkplaceGenieWorkReportError.writeFailed}}
    private func exists(_ url:URL)->Bool{var s=stat();return Darwin.lstat(url.path,&s) == 0}
    private func safe(_ url:URL,isDirectory:Bool) throws {
        var s=stat();guard Darwin.lstat(url.path,&s) == 0,url.resolvingSymlinksInPath().path == url.standardizedFileURL.path,
              isDirectory ? (s.st_mode&S_IFMT) == S_IFDIR : (s.st_mode&S_IFMT) == S_IFREG && s.st_nlink == 1 else{throw WorkplaceGenieWorkReportError.writeFailed}
    }
    private func protect(_ url:URL,isDirectory:Bool) throws {
        try fm.setAttributes([.posixPermissions:isDirectory ? 0o700:0o600],ofItemAtPath:url.path)
        var copy=url,v=URLResourceValues();v.isExcludedFromBackup=true;try copy.setResourceValues(v)
        #if os(iOS)
        try fm.setAttributes([.protectionKey:FileProtectionType.complete],ofItemAtPath:url.path)
        #endif
    }
}
#endif
