// swift-tools-version:5.9
import PackageDescription
let package=Package(name:"CineGeniusProjectDeletionHost",platforms:[.macOS(.v13)],products:[],targets:[
 .target(name:"RoomScannerCore"),
 .target(name:"App",dependencies:["RoomScannerCore"],swiftSettings:[.define("CINEGENIUS_WORKSPACE"),.define("SCREENPLAY_MODEL_TESTS")]),
 .testTarget(name:"ProjectHostTests",dependencies:["App","RoomScannerCore"],swiftSettings:[.define("SCREENPLAY_MODEL_TESTS")])
],swiftLanguageVersions:[.v5])
