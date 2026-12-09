const PLANNER_URL = "https://roadtrip-planner.onrender.com";
document.getElementById("open").addEventListener("click", () => chrome.tabs.create({url: PLANNER_URL}));