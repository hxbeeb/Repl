import type { GeneratedFiles } from "@/lib/types";

/**
 * One small app per stack, written the way models write them: stale versions,
 * missing configs, references to images that do not exist.
 */
const pkg = (dependencies: Record<string, string>, extra: object = {}) =>
  JSON.stringify({ name: "demo", dependencies, ...extra });

const prefix = (dir: string, files: GeneratedFiles): GeneratedFiles =>
  Object.fromEntries(Object.entries(files).map(([k, v]) => [dir + k, v]));

const API = `const BACKEND_URL = "BACKEND_URL";
export const getItems = () => fetch(\`\${BACKEND_URL}/api/items\`).then((r) => r.json());
`;

const react: GeneratedFiles = {
  "package.json": pkg({ react: "^18.2.0", "react-dom": "^18.2.0", "react-router-dom": "^6.22.0" }, {
    devDependencies: { vite: "^5.0.0", "@vitejs/plugin-react": "^4.2.1" },
  }),
  "index.html": `<!DOCTYPE html><html><head><title>App</title></head><body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>`,
  "src/main.jsx": `import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import Home from './pages/Home.jsx';
import './index.css';
ReactDOM.createRoot(document.getElementById('root')).render(<BrowserRouter><Link to="/">Home</Link><Routes><Route path="/" element={<Home />} /></Routes></BrowserRouter>);`,
  "src/index.css": "body { font-family: sans-serif; }",
  "src/services/api.js": API,
  "src/pages/Home.jsx": `import { useEffect, useState } from 'react';
import { getItems } from '@/services/api.js';
export default function Home() {
  const [items, setItems] = useState([]);
  useEffect(() => { getItems().then(setItems).catch(() => {}); }, []);
  return <ul>{items.map((i) => <li key={i.id}>{i.name}</li>)}</ul>;
}`,
};

const next: GeneratedFiles = {
  "package.json": pkg({ next: "^14.2.0", react: "^18.3.1", "react-dom": "^18.3.1" }),
  "next.config.mjs": "export default { images: { unoptimized: true } };",
  "app/layout.jsx": `import './globals.css';
export const metadata = { title: 'App' };
export default function Layout({ children }) { return <html lang="en"><body>{children}</body></html>; }`,
  "app/globals.css": "body { margin: 0; }",
  "app/page.jsx": `'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getItems } from '../lib/api';
export default function Page() {
  const [items, setItems] = useState([]);
  useEffect(() => { getItems().then(setItems).catch(() => {}); }, []);
  return <main><Link href="/about">About</Link>{items.map((i) => <p key={i.id}>{i.name}</p>)}</main>;
}`,
  "app/about/page.jsx": "export default function About() { return <h1>About</h1>; }",
  "lib/api.js": API,
};

const vue: GeneratedFiles = {
  "package.json": pkg({ vue: "^3.4.0", "vue-router": "^4.3.0" }, { devDependencies: { vite: "^5.0.0" } }),
  "index.html": `<!DOCTYPE html><html><head></head><body><div id="app"></div><script type="module" src="/src/main.js"></script></body></html>`,
  "src/main.js": `import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import Home from './views/HomeView.vue';
createApp(App).use(createRouter({ history: createWebHistory(), routes: [{ path: '/', component: Home }] })).mount('#app');`,
  "src/App.vue": "<template><RouterView /></template>",
  "src/services/api.js": API,
  "src/views/HomeView.vue": `<script setup>
import { ref, onMounted } from 'vue';
import { getItems } from '../services/api.js';
const items = ref([]);
onMounted(async () => { items.value = await getItems(); });
</script>
<template><p v-for="i in items" :key="i.id">{{ i.name }}</p></template>`,
};

const svelte: GeneratedFiles = {
  "package.json": pkg({}, { devDependencies: { svelte: "^4.2.0", vite: "^5.0.0", "@sveltejs/vite-plugin-svelte": "^3.0.0" } }),
  "index.html": `<!DOCTYPE html><html><head></head><body><div id="app"></div><script type="module" src="/src/main.js"></script></body></html>`,
  "src/main.js": `import { mount } from 'svelte';
import App from './App.svelte';
export default mount(App, { target: document.getElementById('app') });`,
  "src/App.svelte": `<script>
  import { onMount } from 'svelte';
  import { getItems } from './lib/api.js';
  let items = [];
  $: count = items.length;
  onMount(async () => { items = await getItems(); });
</script>
<h1>{count} items</h1>
{#each items as item (item.id)}<p>{item.name}</p>{/each}`,
  "src/lib/api.js": API,
};

const html: GeneratedFiles = {
  "index.html": `<!DOCTYPE html><html><head><link rel="stylesheet" href="styles.css"></head><body><ul id="list"></ul><script type="module" src="app.js"></script></body></html>`,
  "about.html": "<!DOCTYPE html><html><head></head><body><h1>About</h1></body></html>",
  "styles.css": "body { margin: 0; }",
  "app.js": `import { getItems } from './js/api.js';
getItems().then((items) => { document.getElementById('list').innerHTML = items.map((i) => \`<li>\${i.name}</li>\`).join(''); });`,
  "js/api.js": API,
};

const mobile: GeneratedFiles = {
  "package.json": pkg({
    expo: "~50.0.0", react: "18.2.0", "react-native": "0.73.0",
    "@react-navigation/native": "^6.1.0", "@react-navigation/bottom-tabs": "^6.5.0",
    "@react-native-async-storage/async-storage": "1.21.0", "@expo/vector-icons": "^14.0.0",
  }),
  "app.json": JSON.stringify({ expo: {
    name: "Demo App", slug: "demo-app", icon: "./assets/icon.png",
    splash: { image: "./assets/splash.png" }, plugins: ["expo-router"],
    android: { adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: "#fff" } },
  } }),
  "App.js": `import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import HomeScreen from './src/screens/HomeScreen';
const Tab = createBottomTabNavigator();
export default function App() {
  return (<SafeAreaProvider><NavigationContainer><Tab.Navigator>
    <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarIcon: (p) => <Ionicons name="home" {...p} /> }} />
  </Tab.Navigator></NavigationContainer></SafeAreaProvider>);
}`,
  "src/services/api.js": API,
  "src/screens/HomeScreen.js": `import { useEffect, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getItems } from '../services/api';
export default function HomeScreen() {
  const [items, setItems] = useState([]);
  useEffect(() => { AsyncStorage.getItem('x').then(getItems).then(setItems).catch(() => {}); }, []);
  return <View><Text>Demo home</Text><FlatList data={items} keyExtractor={(i) => String(i.id)} renderItem={({ item }) => <Text>{item.name}</Text>} /></View>;
}`,
};

const express: GeneratedFiles = {
  "server.js": `import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
const app = express();
app.use(cors());
app.use(express.json());
app.get('/api/items', (req, res) => res.json([{ id: 1, name: 'First' }]));
const server = createServer(app);
new WebSocketServer({ server, path: '/ws' }).on('connection', (s) => s.send('hello'));
server.listen(8000, '0.0.0.0');`,
};

const fastify: GeneratedFiles = {
  "server.js": `import Fastify from 'fastify';
import cors from '@fastify/cors';
const app = Fastify();
await app.register(cors, { origin: true });
app.get('/api/items', async () => [{ id: 1, name: 'First' }]);
await app.listen({ port: 8000, host: '0.0.0.0' });`,
  "package.json": pkg({ fastify: "^4.0.0", "@fastify/cors": "^8.0.0" }),
};

const fastapi: GeneratedFiles = {
  "main.py": `from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
class User(BaseModel):
    email: EmailStr
@app.get("/api/items")
def items():
    return [{"id": 1, "name": "First"}]
`,
  "requirements.txt": "fastapi==0.95.0\npydantic==1.10.2\n",
};

const flask: GeneratedFiles = {
  "app.py": `from flask import Flask, jsonify
from flask_cors import CORS
app = Flask(__name__)
CORS(app)
@app.get("/api/items")
def items():
    return jsonify([{"id": 1, "name": "First"}])
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000)
`,
  "requirements.txt": "flask\n",
};

export const FIXTURES: Record<string, GeneratedFiles> = {
  "react + express (one folder, WebSocket)": { ...react, ...express },
  "react + fastify": { ...prefix("frontend/", react), ...prefix("backend/", fastify) },
  "next + fastapi": { ...prefix("frontend/", next), ...prefix("backend/", fastapi) },
  "next + express (one folder)": { ...next, ...express },
  "vue + flask": { ...prefix("frontend/", vue), ...prefix("backend/", flask) },
  "svelte + fastapi (one folder)": { ...svelte, ...fastapi },
  "html + express (one folder)": { ...html, ...express },
  "html + flask": { ...prefix("frontend/", html), ...prefix("backend/", flask) },
  "react native + express": { ...prefix("mobile/", mobile), ...prefix("backend/", express) },
  "react native + fastapi": { ...prefix("mobile/", mobile), ...prefix("backend/", fastapi) },
  "react native only": mobile,
};
