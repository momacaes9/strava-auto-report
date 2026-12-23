// swift-tools-version:5.10
// The math and rules of Lock In, with no UI. `swift test` runs on a Mac (or Linux) without Xcode.
import PackageDescription
let package = Package(
  name: "LockInCore",
  platforms: [.iOS(.v17), .macOS(.v14)],
  products: [.library(name: "LockInCore", targets: ["LockInCore"])],
  targets: [
    .target(name: "LockInCore"),
    .testTarget(name: "LockInCoreTests", dependencies: ["LockInCore"]),
  ]
)
