// swift-tools-version: 5.9
import PackageDescription

// Points at the copies in ios/vendor so the app builds with only Xcode (no Node needed on the Mac).
// `cap sync ios` rewrites this file: restore these two paths afterwards.
let package = Package(
    name: "CapApp-SPM",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "CapApp-SPM",
            targets: ["CapApp-SPM"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../vendor/capacitor-ios"),
        .package(name: "CapgoCapacitorNativeBiometric", path: "../../vendor/native-biometric")
    ],
    targets: [
        .target(
            name: "CapApp-SPM",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios"),
                .product(name: "CapgoCapacitorNativeBiometric", package: "CapgoCapacitorNativeBiometric")
            ]
        )
    ]
)
