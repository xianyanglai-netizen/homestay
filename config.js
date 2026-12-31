// ─────────────────────────────────────────────────────────────
//  云端同步设置（只需要做一次，步骤见 README.md 的「第 2 步」）
//  把 Firebase 网页给你的 firebaseConfig 整段贴过来，盖掉下面这一段。
//  留空的话 app 照样能用，只是数据只存在这一台设备。
//
//  这些值不是密码，公开在 GitHub 上没有关系；
//  保护数据的是登录密码和 firestore.rules。
// ─────────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyBCr97LaSl_Pfu4t0QhgZIdHyl_zRL6NRs",
  authDomain: "homestay-9a230.firebaseapp.com",
  projectId: "homestay-9a230",
  storageBucket: "homestay-9a230.firebasestorage.app",
  messagingSenderId: "355347516862",
  appId: "1:355347516862:web:23346f6cc0118267ebfdef"
};

export default firebaseConfig;
