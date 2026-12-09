const PLANNER_URL = "https://roadtrip-planner-e9q6.onrender.com";
document.getElementById("open").addEventListener("click", () => chrome.tabs.create({url: PLANNER_URL}));