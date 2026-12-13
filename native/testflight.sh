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
archive() {
  local project="$1"
  rm -rf build
  mkdir -p build
  # the whole log goes to build/archive.log; the error lines are kept in widget-errors.txt for the widget project
  xcodebuild -project "$project" -scheme App -configuration Release \
    -destination 'generic/platform=iOS' -archivePath build/Trip.xcarchive \
    -allowProvisioningUpdates DEVELOPMENT_TEAM="$TEAM" CURRENT_PROJECT_VERSION="$BUILD" \
    archive > build/archive.log 2>&1 && return 0
  if [ "$project" = App.xcodeproj ]; then
    grep -E "error|App Group|provisioning profile|entitlement" build/archive.log | sort -u | head -40 > widget-errors.txt
    echo ""
    echo "Why the widget build stopped (also saved in native/ios/App/widget-errors.txt):"
    cat widget-errors.txt
  else
    tail -40 build/archive.log
  fi
  return 1
}
ship() {
  local project="$1"
  archive "$project" || return 1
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
# ./testflight.sh TEAM_ID check   only tries the build with the widget, uploads nothing, and shows why it stops
if [ "${2:-}" = check ]; then
  if archive App.xcodeproj; then echo "The build with the widget works. Run ./testflight.sh TEAM_ID to upload it."; fi
  exit 0
fi
if ! ship App.xcodeproj; then
  echo ""
  echo "The build with the widget did not go through (usually the App Group could not be set up)."
  echo "Building again without the widget. Reminders and the new opening still come with it."
  ship App-NoWidget.xcodeproj
  echo "Note: this build has no home screen widget."
fi
echo "Uploaded build $BUILD. It shows in TestFlight after Apple finishes processing (usually 5 to 30 minutes)."
