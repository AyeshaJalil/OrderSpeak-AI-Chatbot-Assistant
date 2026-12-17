# OrderSpeak AI

OrderSpeak helps Pakistani grocery retailers turn a message into a wholesale order. A shopkeeper can ask for last week’s order with twice as much oil, check the new bill and confirm it before any demo stock is reserved.

This hackathon prototype supports a small set of English, Roman Urdu and Urdu requests. The browser demo runs offline with nine sample products, one retailer and a previous order.

## Try it in a browser

1. Choose **Code → Download ZIP** on GitHub and extract the folder.
2. Open `index.html` in Chrome or Edge. Keep the JavaScript files in the same folder.
3. Send `2 cartons Dalda oil aur 5 packets cheeni`. Choose **Dalda Cooking Oil · 1 L** when asked.
4. Check the total of **PKR 7,870**, select **Confirm order**, then download the PDF invoice.

Use **Reset demo** between scenarios to restore the original prices, stock and order history. Reloading the offline page also resets the session.

| Message | Expected behavior |
| --- | --- |
| `Pichlay haftay wala order bhej dein, bas oil double kar dein` | Copies the sample order, increases the oil from two cartons to four and shows PKR 17,780. The earlier invoice stays unchanged. |
| `10 cartons Pepsi 1.5L bhej dein` | Offers the six cartons in stock and waits for approval. |
| `Aaj Dalda oil ka kya rate hai?` | Shows both oil variants, prices and stock. |
| `2 cartons Pepsi` | Asks which bottle size to use. |
| `5 packets sugar aur 2 cartons XYZ` | Keeps the sugar and asks about the unknown item before confirmation. |

## Run the local server

Use Node.js 22 or newer. The project uses built-in Node modules.

```sh
git clone https://github.com/AyeshaJalil/orderspeak-ai.git
cd orderspeak-ai
node server.js
```

Open [the local demo](http://127.0.0.1:8787). The browser and server share the same ordering logic in `engine.js`. The local server keeps a single demo session in memory. Restarting it clears changes.

### Optional voice and model integration

Copy `.env.example` to `.env` and set `GROQ_API_KEY` locally. For text extraction, also set `GROQ_CHAT_MODEL` to a model in your account that supports JSON object responses. Start the server with the following command.

```sh
node --env-file=.env server.js
```

The local parser handles common phrases. The server can send unrecognized text to Groq for a draft proposal. Voice recording and audio uploads use Groq transcription. Review the transcript before sending it. Keep API keys in the local environment and use sample orders for testing. Live model and microphone behavior still need testing with a configured account.

[Groq text generation](https://console.groq.com/docs/text-chat) · [Groq transcription](https://console.groq.com/docs/speech-to-text)

## Run the tests

```sh
node --test engine.test.js ui.smoke.test.js
```

The tests cover product clarification, repeat orders, combined stock checks, order totals, draft cancellation, duplicate confirmations and PDF generation. The interface smoke test uses a simulated document.

## Local API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/config` | Check whether text extraction and transcription are configured. |
| GET | `/api/state` | Read the current catalogue, conversation, draft and history. |
| POST | `/api/chat/message` | Submit a message such as `{"text":"2 cartons Dalda oil"}`. |
| POST | `/api/chat/action` | Submit an action such as `{"type":"confirm","version":4}`. Use the latest draft version from the server. |
| POST | `/api/chat/voice` | Send audio bytes with Content-Type and X-Filename headers to receive a transcript. |
| POST | `/api/reset` | Restore the sample session. |

## Prototype boundaries

The prices, quantities, customer and invoices are illustrative. Review every draft because the local vocabulary is limited. The server binds to the local machine for a single demo retailer. Keep it local until authentication, access controls, durable storage and transactional inventory updates are in place. This version has no live WhatsApp connection, distributor dashboard, order fulfillment or payment collection.
