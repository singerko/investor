.PHONY: init install add dev test build cap-init cap-sync version rebuild-apk sign install-apk deploy

# Initialize a new React+TS project (only run once on empty dir)
init:
	podman run --rm -v "$$(pwd):/app" -w "/app" node:20 npx -y create-vite@latest . --template react-ts
	podman run --rm -v "$$(pwd):/app" -w "/app" node:20 npm install

# Run npm install in a container
install:
	podman run --rm -v "$$(pwd):/app" -w "/app" node:20 npm install

# Run npm install <package> in a container
# Usage: make add PKG="package-name"
add:
	podman run --rm -v "$$(pwd):/app" -w "/app" node:20 npm install $(PKG)

# Run dev server in a container
# Maps port 5173
dev:
	podman run --rm -it -v "$$(pwd):/app" -w "/app" -p 5173:5173 node:20 npm run dev -- --host

# Run tests in a container
test:
	podman run --rm -v "$$(pwd):/app" -w "/app" node:20 npm test

# Build web assets in a container (includes tests)
build: test
	podman run --rm -v "$$(pwd):/app" -w "/app" node:20 npm run build

# Capacitor Init (Run once after init)
cap-init:
	podman run --rm -v "$$(pwd):/app" -w "/app" node:20 npm install @capacitor/core @capacitor/cli @capacitor/android
	podman run --rm -v "$$(pwd):/app" -w "/app" node:20 npx cap init Investor com.singer.investor --web-dir dist

# Sync Capacitor
cap-sync:
	podman run --rm -v "$$(pwd):/app" -w "/app" node:20 npx cap sync

# Bump version (patch)
version:
	podman run --rm -v "$$(pwd):/app" -w "/app" node:20 npm version patch --no-git-tag-version

# Full rebuild: Web Build -> Cap Sync -> Gradle Assemble -> Copy APK
rebuild-apk: version build
	make cap-sync
	podman run --rm -v "$$(pwd):/project" -w "/project/android" docker.io/mingc/android-build-box bash -c "./gradlew assembleDebug"
	cp android/app/build/outputs/apk/debug/app-debug.apk ./Investor.apk
	@echo "Build complete! APK is at ./Investor.apk"

sign:
	../android.sign.sh Investor.apk Investor.sign.apk

install-apk:
	adb install -r Investor.sign.apk

deploy: rebuild-apk sign install-apk
