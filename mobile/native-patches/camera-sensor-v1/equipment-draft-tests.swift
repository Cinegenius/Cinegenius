
final class CameraSensorDraftTests:XCTestCase {
    private let parse:(String)->Double? = {Double($0.replacingOccurrences(of:",",with:"."))}
    private func original()throws->FilmPlanEquipment {
        let sensor=try XCTUnwrap(FilmPlanCameraCatalog.lookup("arri-alexa-35")?.snapshot(modeID:"4k-16-9"))
        return .init(camera:.init(manufacturer:"ARRI",series:"Signature Prime",catalogID:"arri-signature-prime",focalLengthMM:35,lensType:.prime,sensor:sensor,fovMode:.calculated))
    }
    private func draft(_ value:FilmPlanEquipment?)->FilmPlanEquipmentFormDraft {FilmPlanEquipmentFormDraft(value,display:{String($0).replacingOccurrences(of:".",with:",")})}
    func testOpeningAndClosingDoesNotRewriteCameraOrSavedPrecision()throws {
        let value=try original();let d=draft(value);let result=d.resolved(for:.camera,parse:parse)
        XCTAssertTrue(result.valid);XCTAssertEqual(result.value,value)
        XCTAssertEqual(d.bodyChoice,"arri-alexa-35");XCTAssertEqual(d.modeChoice,"4k-16-9")
    }
    func testBodyChangeRequiresExplicitModeAndPreservesLens()throws {
        let value=try original();var d=draft(value)
        d.chooseBody("arri-alexa-mini-lf")
        XCTAssertEqual(d.modeChoice,"");XCTAssertFalse(d.resolved(for:.camera,parse:parse).valid)
        d.chooseMode("45k-open-gate");let result=d.resolved(for:.camera,parse:parse)
        XCTAssertTrue(result.valid);XCTAssertEqual(result.value?.camera?.sensor?.widthMM,36.7)
        XCTAssertEqual(result.value?.camera?.catalogID,value.camera?.catalogID)
        XCTAssertEqual(result.value?.camera?.focalLengthMM,35)
    }
    func testModeFromAnotherBodyIsNeverSilentlyAccepted()throws {
        var d=draft(try original());d.chooseBody("sony-burano");d.chooseMode("4k-16-9")
        XCTAssertFalse(d.resolved(for:.camera,parse:parse).valid)
    }
    func testCustomCommaDecimalsAndUnfinishedInputAreSynchronous()throws {
        var d=draft(try original());d.chooseBody(FilmPlanEquipmentFormDraft.custom)
        d.sensorWidth="35,64";d.sensorHeight="20,05"
        var result=d.resolved(for:.camera,parse:parse)
        XCTAssertTrue(result.valid);XCTAssertEqual(result.value?.camera?.sensor?.widthMM,35.64)
        XCTAssertNil(result.value?.camera?.sensor?.cameraID)
        for bad in ["",",","nan","-1","101"] {
            d.sensorWidth=bad;result=d.resolved(for:.camera,parse:parse)
            XCTAssertFalse(result.valid);XCTAssertNil(result.value)
        }
    }
    func testClearingSensorRequiresLeavingCalculatedMode()throws {
        var d=draft(try original());d.chooseBody("")
        XCTAssertFalse(d.resolved(for:.camera,parse:parse).valid)
        d.calculatedFOV=false
        let result=d.resolved(for:.camera,parse:parse)
        XCTAssertTrue(result.valid);XCTAssertNil(result.value?.camera?.sensor);XCTAssertNil(result.value?.camera?.fovMode)
        XCTAssertEqual(result.value?.camera?.focalLengthMM,35)
    }
    func testUnknownFutureLensRetainedWhenOnlySensorChanges()throws {
        var value=try original();value.camera?.catalogID="future-lens";value.camera?.manufacturer="Future";value.camera?.series="Future Prime"
        var d=draft(value);d.chooseMode("2k-s16")
        let result=d.resolved(for:.camera,parse:parse)
        XCTAssertTrue(result.valid);XCTAssertEqual(result.value?.camera?.catalogID,"future-lens")
        XCTAssertEqual(result.value?.camera?.series,"Future Prime")
    }
    func testFutureSensorSnapshotRetainedWhenOnlyLensChanges()throws {
        var value=try original()
        value.camera?.sensor = .init(cameraModel:"Future body",recordingMode:"Future crop",widthMM:31.234567,heightMM:21.123456,cameraID:"future-body",modeID:"crop",revision:"2027-v1")
        var d=draft(value);XCTAssertEqual(d.bodyChoice,FilmPlanEquipmentFormDraft.custom)
        d.chooseFocal("40.0")
        let result=d.resolved(for:.camera,parse:parse)
        XCTAssertTrue(result.valid);XCTAssertEqual(result.value?.camera?.sensor,value.camera?.sensor)
        XCTAssertEqual(result.value?.camera?.focalLengthMM,40)
    }
    func testAnamorphicSwitchCannotKeepCalculatedMode()throws {
        var d=draft(try original());d.chooseLensType(.anamorphic)
        XCTAssertFalse(d.resolved(for:.camera,parse:parse).valid)
        d.calculatedFOV=false
        XCTAssertTrue(d.resolved(for:.camera,parse:parse).valid)
    }
    func testEmptyCameraDoesNotInventModeLensOrSensor()throws {
        var d=draft(nil);d.edited=true
        let result=d.resolved(for:.camera,parse:parse)
        XCTAssertTrue(result.valid);XCTAssertNil(result.value)
        d.calculatedFOV=true;XCTAssertFalse(d.resolved(for:.camera,parse:parse).valid)
    }
    func testUnrelatedCraneEditPreservesAllOptics()throws {
        let value=try original();var d=draft(value);d.armInput="12,5";d.edited=true
        let result=d.resolved(for:.cameraCrane,parse:parse)
        XCTAssertTrue(result.valid);XCTAssertEqual(result.value?.camera,value.camera)
        XCTAssertEqual(result.value?.craneArmLengthMetres,12.5)
    }
}

final class CameraSensorLocaleTests:XCTestCase {
    let locales=["de","en","es","it","fr","cs","hu","nl","nl-BE","sv","pl","pt-PT","zh-Hans","ja","ko","ru","uk"]
    func testActualParserAndDraftKeepPrecisionInAll17Locales()throws {
        for locale in locales {
            let strings=CameraSensorLocaleParser(locale:locale)
            let separator=Locale(identifier:locale).decimalSeparator ?? "."
            var d=FilmPlanEquipmentFormDraft()
            d.chooseBody(FilmPlanEquipmentFormDraft.custom)
            d.sensorWidth="35"+separator+"640123";d.sensorHeight="20"+separator+"050456"
            let result=d.resolved(for:.camera,parse:strings.parseNumber)
            XCTAssertTrue(result.valid,locale)
            XCTAssertEqual(try XCTUnwrap(result.value?.camera?.sensor?.widthMM),35.640123,accuracy:0.00000001,locale)
            XCTAssertEqual(try XCTUnwrap(result.value?.camera?.sensor?.heightMM),20.050456,accuracy:0.00000001,locale)
        }
    }
    func testActualParserRejectsIncompleteTrailingAndMixedNumericText()throws {
        for locale in locales {
            let strings=CameraSensorLocaleParser(locale:locale)
            let separator=Locale(identifier:locale).decimalSeparator ?? "."
            for invalid in ["",separator,"35"+separator,"35mm","35x24","NaN","Infinity","1,2.3"] {
                XCTAssertNil(strings.parseNumber(invalid),locale+" / "+invalid)
            }
        }
    }
}
