// src/screens/Dashboard.js
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
  ActivityIndicator,
  Image,
} from "react-native";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system/legacy";
import { parseIntent } from "../utils/nlu"; 

const DEEPGRAM_API_KEY = "e636d95cfe1b7864f1561fc028191a74b4203fe6";

// Local product list
const products = [
  {
    id: 1,
    name: "Dosa Batter",
    price: 120,
    category: "breakfast",
    image: "https://www.vegrecipesofindia.com/wp-content/uploads/2021/07/dosa-recipe-2.jpg",
  },
  {
    id: 2,
    name: "Idli Batter",
    price: 100,
    category: "breakfast",
    image: "https://shriandsam.com/cdn/shop/articles/Untitled_design_20.png?v=1626950864&width=2240",
  },
  {
    id: 3,
    name: "Bread",
    price: 50,
    category: "bakery",
    image: "https://img.freepik.com/premium-photo/slice-bread-white-background-isolated-with-clipping-path_41722-1877.jpg",
  },
  {
    id: 4,
    name: "Corn Flakes",
    price: 280,
    category: "breakfast",
    image: "https://www.shutterstock.com/image-photo/crispy-gold-corn-flakes-white-600nw-2145943503.jpg",
  },
  {
    id: 5,
    name: "Milk 1L",
    price: 60,
    category: "dairy",
    image: "https://img.freepik.com/premium-photo/glass-bottle-fresh-milk-isolated-white-background_252965-47.jpg",
  },
];

export default function Dashboard() {
  const [recording, setRecording] = useState(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(products);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);

  // === main query handler (syncs typed + voice) ===
  const runTextQuery = (text) => {
    if (!text || !text.trim()) {
      setResults(products);
      return;
    }

    const intentObj = parseIntent(text);
    console.log("NLU parsed:", intentObj);

    if (intentObj.intent === "add_to_cart") {
      const matched = findProductByName(intentObj.product);
      if (matched) {
        addToCart(matched, intentObj.quantity || 1);
      } else {
        Alert.alert("Product not found", `Could not find "${intentObj.product}"`);
      }
    } else if (intentObj.intent === "search") {
      searchByMachineQuery({ category: intentObj.category, price: intentObj.price });
    } else {
      // fallback: plain search
      searchProducts(text);
    }
  };

  // === product helpers ===
  const searchProducts = (text) => {
    const t = (text || "").trim();
    if (!t) {
      setResults(products);
      return;
    }
    const lowered = t.toLowerCase();
    const filtered = products.filter(
      (p) =>
        p.name.toLowerCase().includes(lowered) ||
        (p.category && p.category.toLowerCase().includes(lowered))
    );
    setResults(filtered);
  };

  const searchByMachineQuery = (mq) => {
    let items = products.slice();
    if (!mq) {
      setResults(items);
      return;
    }
    if (mq.category) {
      items = items.filter((i) =>
        (i.category || "").toLowerCase().includes(mq.category.toLowerCase())
      );
    }
    if (mq.price && mq.price.max) {
      items = items.filter((i) => i.price <= mq.price.max);
    }
    setResults(items);
  };

  const findProductByName = (productText) => {
    if (!productText) return null;
    const t = productText.toLowerCase();
    let match = products.find((p) => p.name.toLowerCase().includes(t));
    if (match) return match;

    // fallback: try substrings/tokens
    const tokens = t.split(/\s+/).filter(Boolean);
    for (let i = 0; i < tokens.length; i++) {
      const sub = tokens.slice(i).join(" ");
      match = products.find((p) => p.name.toLowerCase().includes(sub));
      if (match) return match;
    }
    for (const tok of tokens) {
      match = products.find((p) => p.name.toLowerCase().includes(tok));
      if (match) return match;
    }
    return null;
  };

  const addToCart = (product, qty = 1) => {
    if (!product) return;
    setCart((prev) => {
      const copy = [...prev];
      const index = copy.findIndex((p) => p.id === product.id);
      if (index !== -1) {
        copy[index].qty += qty;
      } else {
        copy.push({ ...product, qty });
      }
      return copy;
    });
    Alert.alert("Added to cart", `${qty} × ${product.name}`);
  };

  const removeFromCart = (id) => {
    setCart((prev) => prev.filter((it) => it.id !== id));
  };

  const updateQuantity = (id, newQty) => {
    if (newQty <= 0) {
      removeFromCart(id);
      return;
    }
    setCart((prev) =>
      prev.map((it) => (it.id === id ? { ...it, qty: newQty } : it))
    );
  };

  const getTotal = () =>
    cart.reduce((sum, it) => sum + (it.price || 0) * (it.qty || 1), 0);

  // === voice recording & upload ===
  const startRecording = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission required", "Microphone access needed.");
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(recording);
    } catch (err) {
      console.error("Recording failed", err);
      Alert.alert("Error", "Failed to start recording");
    }
  };

  const stopRecording = async () => {
    if (!recording) return;
    setLoading(true);
    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(null);
      console.log("Recorded file at:", uri);

      const response = await FileSystem.uploadAsync(
        "https://api.deepgram.com/v1/listen",
        uri,
        {
          headers: {
            Authorization: `Token ${DEEPGRAM_API_KEY}`,
            "Content-Type": "audio/m4a",
          },
          httpMethod: "POST",
          uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
        }
      );

      const result = JSON.parse(response.body);
      const transcript =
        result?.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? null;

      if (!transcript) {
        Alert.alert("No transcript", "Could not transcribe the audio.");
        setLoading(false);
        return;
      }

      setQuery(transcript);
      runTextQuery(transcript); // ✅ now voice reuses the same flow
    } catch (err) {
      console.error("Upload error", err);
      Alert.alert("Error", "Failed to transcribe audio.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>🛒 Retail App</Text>

      <View style={styles.searchRow}>
        <View style={styles.inputWrapper}>
          <TextInput
            style={styles.input}
            placeholder="Search products..."
            value={query}
            onChangeText={(t) => setQuery(t)} // only update input
            returnKeyType="search"
            onSubmitEditing={() => runTextQuery(query)} // run NLU only when Enter pressed
          />
          {query.length > 0 && (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={() => {
                setQuery("");
                setResults(products);
              }}
            >
              <Text style={styles.clearText}>×</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={styles.searchButton}
          onPress={() => runTextQuery(query)} // run NLU only on button press
        >
          <Text style={styles.searchButtonText}>Search</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.micButton, recording ? styles.stopMic : null]}
          onPress={recording ? stopRecording : startRecording}
        >
          <Text style={styles.micText}>{recording ? "⏹" : "🎙️"}</Text>
        </TouchableOpacity>
      </View>

      {loading ? <ActivityIndicator size="large" color="#007AFF" /> : null}

      <FlatList
        data={results}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Image source={{ uri: item.image }} style={styles.productImage} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.product}>
                {item.name} - ₹{item.price}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.cartButton}
              onPress={() => addToCart(item, 1)}
            >
              <Text style={styles.cartButtonText}>Add</Text>
            </TouchableOpacity>
          </View>
        )}
      />

      <View style={styles.cartSummary}>
        <Text style={styles.cartText}>
          Items in Cart: {cart.reduce((s, it) => s + (it.qty || 1), 0)} | Total: ₹
          {getTotal()}
        </Text>

        <FlatList
          data={cart}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <View style={styles.cartItem}>
              <Text style={{ flex: 1 }}>
                {item.name} - ₹{item.price} × {item.qty}
              </Text>
              <View style={styles.cartActions}>
                <TouchableOpacity
                  style={styles.qtyButton}
                  onPress={() => updateQuantity(item.id, item.qty - 1)}
                >
                  <Text style={styles.qtyText}>−</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.qtyButton}
                  onPress={() => updateQuantity(item.id, item.qty + 1)}
                >
                  <Text style={styles.qtyText}>+</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={styles.removeButton}
                onPress={() => removeFromCart(item.id)}
              >
                <Text style={styles.removeButtonText}>Remove</Text>
              </TouchableOpacity>
            </View>
          )}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#fff" },
  title: { fontSize: 22, fontWeight: "bold", marginBottom: 15 },
  searchRow: { flexDirection: "row", alignItems: "center", marginBottom: 15 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ccc",
    padding: 10,
    borderRadius: 5,
  },
  searchButton: {
    marginLeft: 8,
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: "orange",
    borderRadius: 5,
  },
  searchButtonText: { color: "#fff", fontWeight: "bold" },
  micButton: {
    marginLeft: 8,
    padding: 10,
    backgroundColor: "#007bff",
    borderRadius: 5,
  },
  stopMic: { backgroundColor: "red" },
  micText: { color: "#fff", fontSize: 18 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    marginBottom: 10,
  },
  product: { fontSize: 16 },
  productImage: { width: 60, height: 60, borderRadius: 6 },
  cartButton: {
    backgroundColor: "green",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 5,
    marginLeft: 10,
  },
  cartButtonText: { color: "#fff", fontWeight: "bold" },
  cartSummary: {
    padding: 15,
    borderTopWidth: 1,
    borderColor: "#ccc",
    marginTop: 10,
  },
  cartText: { fontSize: 16, fontWeight: "bold", marginBottom: 10 },
  cartItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderColor: "#eee",
  },
  cartActions: {
    flexDirection: "row",
    marginRight: 10,
  },
  qtyButton: {
    backgroundColor: "#ddd",
    paddingHorizontal: 10,
    borderRadius: 6,
    marginHorizontal: 2,
  },
  qtyText: { fontSize: 18, fontWeight: "bold" },
  removeButton: {
    backgroundColor: "red",
    paddingHorizontal: 8,
    borderRadius: 4,
  },
  removeButtonText: { color: "#fff" },
  inputWrapper: {
    flex: 1,
    position: "relative",
    justifyContent: "center",
  },
  clearButton: {
    position: "absolute",
    right: 10,
    padding: 4,
  },
  clearText: {
    fontSize: 18,
    color: "gray",
  },
});
