# Voice-Enabled Retail App using AI

This project is a simple **React Native retail app** with **voice-enabled product search and ordering**.  
Users can search products using **text input** or **voice commands**, and add items to the cart using natural language.

---

## Features

- **Text Search**
  - Search products by name, category, or price.
  - Example: `Show me breakfast items under 200`.

- **Voice Search (Deepgram API)**
  - Speak queries like:
    - `Order 2 packs of dosa batter` → Adds 2 dosa batter to cart.
    - `Show me dairy items` → Filters dairy products.
    - `Show me items under 100` → Filters products priced ≤ 100.
  
- **Natural Language Understanding (NLU)**
  - Converts human commands into structured queries:
    ```json
    {
      "intent": "add_to_cart",
      "product": "bread",
      "quantity": 2
    }
    ```

- **Cart System**
  - Add, remove, and update quantities of products.
  - Plus (➕) / Minus (➖) buttons for adjusting cart items.
  - Cart summary with total cost.

- **Product Catalog**
  - Preloaded sample items with images and categories:
    - Dosa Batter, Idli Batter, Bread, Corn Flakes, Milk, etc.

---

## Demo

🎥 [Watch Demo Video](<https://drive.google.com/file/d/1E28Xkgdd537L1CKYZS7gGUaHTQ6tSRcx/view?usp=drivesdk>)

---

## Tech Stack

- **React Native (Expo)**
- **Deepgram API** (Speech-to-Text)
- **Custom NLU** (Regex + number words parser)
- **Expo-AV** (Audio recording)
- **Expo FileSystem** (Upload audio to Deepgram)

---

## Setup Instructions

1. **Clone the repo**
   ```bash
   git clone https://github.com/<your-username>/retail-voice-app.git
   cd retail-voice-app
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Add your Deepgram API key**  
   In `Dashboard.js`, replace:
   ```js
   const DEEPGRAM_API_KEY = "your_api_key_here";
   ```

4. **Run the app**
   ```bash
   npx expo start
   ```

5. Open the app in:
   - Expo Go (on Android/iOS)
   - Emulator / Simulator

---

## Project Structure

```
src/
 ├── screens/
 │    └── Dashboard.js     # Main app screen
 ├── utils/
 │    └── nlu.js           # Natural language understanding logic
 └── App.js                # Entry point
```

---

## Example Voice/Text Commands

### ✅ Ordering products
- `Order dosa batter`
- `Order 2 bread`
- `Buy three milk`

### ✅ Price filters
- `Show me items under 200`
- `List items below 100`

### ✅ Category filters
- `Show me breakfast items`
- `List dairy`
- `Find fruits`

### ✅ Default search
- `Bread`
- `Milk`

---

## Author
- **Adhirshya**
- Internship Assignment Submission
