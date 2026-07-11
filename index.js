require('dotenv').config();
const { ethers } = require("ethers");
const http = require('http'); // HTTP server add kiya

const RPC_URL = process.env.WSS_URL;
const provider = new ethers.JsonRpcProvider(RPC_URL);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

const usdtAbi = ["event Transfer(address indexed from, address indexed to, uint256 value)"];
const coreAbi = ["function forwardUserFunds(address _user, uint256 _amount) external", "function getUsersBatch(uint256 start, uint256 limit) external view returns (address[] memory)"];

// Variable se address uthaye ga, nahi mila toh default use karega
const usdtAddress = process.env.USDT_ADDRESS || "0x9e5AAC1Ba1a2e6aEd6b32689DFcF62A509Ca96f3";
const usdtContract = new ethers.Contract(usdtAddress, usdtAbi, provider);
const coreContract = new ethers.Contract(process.env.CONTRACT_ADDRESS, coreAbi, wallet);

let registeredUsers = new Set();

async function syncUsers() {
    registeredUsers.clear();
    let start = 0;
    while (true) {
        try {
            const batch = await coreContract.getUsersBatch(start, 100);
            if (batch.length === 0) break;
            batch.forEach(u => registeredUsers.add(u.toLowerCase()));
            start += 100;
        } catch (e) { break; }
    }
    console.log(`[+] Total Users: ${registeredUsers.size}`);
}

async function processTransfer(to, value) {
    if (registeredUsers.has(to.toLowerCase())) {
        console.log(`⚡ TRANSFER DETECTED: ${to}`);
        try {
            const tx = await coreContract.forwardUserFunds(to, value, { gasLimit: 600000 });
            console.log(`[✓] SUCCESS: ${tx.hash}`);
        } catch (err) { console.error(`[-] ERROR: ${err.message}`); }
    }
}

async function startBot() {
    await syncUsers();
    console.log("🚀 BOT IS LIVE ON RENDER...");
    usdtContract.on("Transfer", async (from, to, value) => {
        await processTransfer(to, value);
    });
}

// Render/Cloud services ke liye Port bind karna zaruri hai
const PORT = process.env.PORT || 3000;
http.createServer((req, res) => {
    res.writeHead(200);
    res.end('Bot is running');
}).listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    startBot().catch(console.error);
});
