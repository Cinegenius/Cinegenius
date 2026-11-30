#!/usr/bin/env python3
"""Exercise the exact UI draft declaration with synthetic inputs, without SwiftUI.
Usage: verify-draft.py SOURCE_ROOT NEW_OUTPUT_DIRECTORY
Requires Swift on PATH. No app build, account calls or installation.
"""
from pathlib import Path
import shutil,subprocess,sys
source=Path(sys.argv[1]).resolve();output=Path(sys.argv[2]).resolve()
if output.exists():raise SystemExit('Use a new output directory to preserve prior evidence')
shutil.copytree(source/'mobile/ios/RoomScannerCore',output,ignore=shutil.ignore_patterns('.build','.swiftpm'))
ui=(source/'mobile/ios/App/App/RoomScanner/FilmPlanEquipmentFields.swift').read_text()
start=ui.index('struct FilmPlanEquipmentFormDraft:')
end=ui.index('\nenum FilmPlanCablePickerPresentation:',start)
draft=ui[start:end]
strings=(source/'mobile/ios/App/App/RoomScanner/ScannerStrings.swift').read_text()
parser=strings[strings.index('    func parseNumber('):strings.index('    func summary(')]
parser='struct CameraSensorLocaleParser { var locale:String\n'+parser+'}\n'
tests=Path(__file__).with_name('equipment-draft-tests.swift').read_text()
(output/'Tests/RoomScannerCoreTests/CameraSensorDraftTests.swift').write_text('import Foundation\nimport XCTest\n@testable import RoomScannerCore\n'+draft+parser+tests)
raise SystemExit(subprocess.run(['swift','test','--package-path',str(output)]).returncode)
