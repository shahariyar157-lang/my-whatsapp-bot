const { makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const pino = require("pino");

const ai = new GoogleGenerativeAI("AIzaSyD9LEUDNupwxHfRCzRL11YvLXo1fCWgQ3I");
const MY_NUMBER = "8801328691437";

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState("auth_info_baileys");
    
    const sock = makeWASocket({ 
        logger: pino({ level: "silent" }), 
        auth: state, 
        printQRInTerminal: false,
        mobile: false,
        browser: ["Ubuntu", "Chrome", "20.0.04"]
    });

    if (!sock.authState.creds.registered) {
        setTimeout(async () => {
            try {
                let code = await sock.requestPairingCode(MY_NUMBER);
                console.log(`\n🔑 আপনার নতুন হোয়াটসঅ্যাপ পেয়ারিং কোড (OTP): ${code}\n`);
            } catch (err) { 
                console.error("Error generating code:", err); 
            }
        }, 3000);
    }

    sock.ev.on("creds.update", saveCreds);
    
    sock.ev.on("messages.upsert", async ({ messages }) => {
        const msg = messages[0];
        if (!msg.message || msg.key.fromMe) return;
        
        const from = msg.key.remoteJid;
        const textMessage = msg.message.conversation || msg.message.extendedTextMessage?.text;
        
        if (textMessage) {
            try {
                if (textMessage.startsWith('!forward')) {
                    await sock.sendMessage('8801328691437@s.whatsapp.net', { forward: msg });
                    return;
                }
                
                const model = ai.getGenerativeModel({ model: "gemini-2.5-flash" });
                const result = await model.generateContent(textMessage);
                
                if (result && result.response && result.response.text) { 
                    await sock.sendMessage(from, { text: result.response.text() }, { quoted: msg }); 
                }
            } catch (error) { 
                console.error("AI Error:", error); 
            }
        }
    });

    sock.ev.on("connection.update", (update) => { 
        const { connection, lastDisconnect } = update;
        if (connection === "close") {
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log("কানেকশন বন্ধ হয়েছে। পুনরায় চেষ্টা করা হচ্ছে...", shouldReconnect);
            if (shouldReconnect) startBot();
        } else if (connection === "open") {
            console.log("\n✅ নির্দিষ্ট নাম্বার তালিকা সহ বাল্ক এআই বট এখন সম্পূর্ণ প্রস্তুত!\n"); 
        }
    });
}
startBot();
