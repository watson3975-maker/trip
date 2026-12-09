// swift-tools-version: 5.9
import PackageDescription

// Vendored from @capgo/capacitor-native-biometric 9.0.0 (MIT), iOS sources only.
let package = Package(
    name: "CapgoCapacitorNativeBiometric",
    platforms: [.iOS(.v16)],
    products: [
        .library(name: "CapgoCapacitorNativeBiometric", targets: ["NativeBiometricPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../capacitor-ios")
    ],
    targets: [
        .target(
            name: "NativeBiometricPlugin",
            dependencies: [.product(name: "Capacitor", package: "capacitor-ios")],
            path: "Sources/NativeBiometricPlugin")
    ]
)
