// Test runs use mock demo data unless a test opts in. Real-data mode is the app default.
process.env["VITE_REAL_DATA_ENABLED"] ??= "false";
process.env["VITE_LOCAL_PHOTOS"] ??= "false";
