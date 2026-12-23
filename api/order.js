// Vercel Serverless Function: api/order.js
// Receives guest orders from index.html and forwards them to your Staff WhatsApp Group via Green-API.

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const {
    homestayName,
    roomNumber,
    guestName,
    spiceLevel,
    specialRequirements,
    items,
    total
  } = req.body || {};

  // Basic validation
  if (!roomNumber || !guestName || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      error: "Room number, guest name, and at least one item are required."
    });
  }

  // Secret keys stored safely in Vercel Environment Variables
  const apiUrl = (process.env.GREEN_API_URL || "").replace(/\/+$/, "");
  const idInstance = process.env.GREEN_API_ID_INSTANCE;
  const apiTokenInstance = process.env.GREEN_API_TOKEN;
  const staffGroupId = process.env.WHATSAPP_STAFF_GROUP_ID;

  if (!apiUrl || !idInstance || !apiTokenInstance || !staffGroupId) {
    return res.status(500).json({
      error: "Server WhatsApp settings are missing. Please check Vercel Environment Variables."
    });
  }

  // Short readable order ID & India Standard Time timestamp
  const orderId = "ORD-" + Math.floor(1000 + Math.random() * 9000);
  const timeIST = new Date().toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "short"
  });

  const itemLines = items
    .map((item) => `• ${item.qty}x ${item.name} (₹${item.subtotal})`)
    .join("\n");

  const message = [
    `🍽️ *NEW ROOM ORDER* (${orderId})`,
    homestayName ? `🏡 ${homestayName}` : null,
    `🕒 ${timeIST}`,
    `──────────────────`,
    `🚪 *Room:* ${roomNumber}`,
    `👤 *Guest:* ${guestName}`,
    `──────────────────`,
    itemLines,
    `──────────────────`,
    `💰 *Total:* ₹${total}`,
    `🌶️ *Spice Level:* ${spiceLevel || "Not specified"}`,
    `📝 *Special Req:* ${specialRequirements ? specialRequirements : "None"}`
  ]
    .filter(Boolean)
    .join("\n");

  const endpoint = `${apiUrl}/waInstance${idInstance}/sendMessage/${apiTokenInstance}`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chatId: staffGroupId,
        message
      })
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error("Green-API error:", result);
      return res.status(502).json({
        error: "Failed to deliver order to WhatsApp group."
      });
    }

    return res.status(200).json({
      success: true,
      orderId,
      messageId: result.idMessage || null
    });
  } catch (err) {
    console.error("Order forward error:", err);
    return res.status(500).json({
      error: "Server error while sending order to WhatsApp."
    });
  }
};
