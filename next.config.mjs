// APK=1 builds plain static files for the Android app. The web build is unchanged.
export default process.env.APK ? { output: "export" } : {};
