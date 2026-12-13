#!/bin/bash
# Builds the Trip iPhone app and uploads it to TestFlight. Run on a Mac with Xcode,
# signed in to Xcode (Settings > Accounts) with an Apple ID on the developer team.
#   ./testflight.sh TEAM_ID        (TEAM_ID = the 10-character team ID, Membership details on developer.apple.com)
set -euo pipefail
TEAM="${1:?Give the 10-character Apple team ID}"
cd "$(dirname "$0")/ios/App"
BUILD="$(date +%Y%m%d%H%M)"   # each upload needs a higher build number
# Archive and upload one Xcode project. The full project has the home screen widget, which needs the
# App Group group.com.contracapital.eoytrip (Xcode registers it by itself with -allowProvisioningUpdates).
# If that fails, the same app is built again from App-NoWidget.xcodeproj: reminders and the rest still work.
ship() {
  local project="$1"
  rm -rf build
  xcodebuild -project "$project" -scheme App -configuration Release \
    -destination 'generic/platform=iOS' -archivePath build/Trip.xcarchive \
    -allowProvisioningUpdates DEVELOPMENT_TEAM="$TEAM" CURRENT_PROJECT_VERSION="$BUILD" \
    archive || return 1
  cat > build/ExportOptions.plist <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$TEAM</string>
  <key>signingStyle</key><string>automatic</string>
  <key>testFlightInternalTestingOnly</key><true/>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
PLIST
  xcodebuild -exportArchive -archivePath build/Trip.xcarchive \
    -exportOptionsPlist build/ExportOptions.plist -exportPath build/export -allowProvisioningUpdates || return 1
}
if ! ship App.xcodeproj; then
  echo ""
  echo "The build with the widget did not go through (usually the App Group could not be set up)."
  echo "Building again without the widget. Reminders and the new opening still come with it."
  ship App-NoWidget.xcodeproj
  echo "Note: this build has no home screen widget."
fi
echo "Uploaded build $BUILD. It shows in TestFlight after Apple finishes processing (usually 5 to 30 minutes)."
