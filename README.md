# TS Homestay 民宿管理

自己家里用的民宿管理 app。一套程序，Windows、Android、iPhone 都能装，没有网络也能用。

| 功能 | 内容 |
|---|---|
| 客房 | 房间资料、大房/小房、空房/有客人/待打扫/维修、日历（月历和日程两种） |
| 价钱 | 每间房各有平日价、周末价、好友价；另外可加节日价；每张订单还能自己定价 |
| 客人 | 名字、电话、住过几次、以前全部订单 |
| 账本 | 收入、支出（11 类）、每月净赚、六个月走势、入住率、哪间房赚得多、谁还没付清 |
| 报表 | 月报、年报、报税总结；可打印、存 PDF、导出 Excel（CSV）；以前的账可以从 Excel（.xlsx / CSV）导入 |
| 外观 | 中文 / English、三种字体大小 |

在网址后面加 `?demo` 可以用示例资料试玩，不会碰到真正的资料。

---

## 第 1 步：放上 GitHub（约 5 分钟）

1. 登录 GitHub，按右上角 **+ → New repository**，名称填 `homestay`，选 **Public**，按 **Create repository**。
   （免费账号要 Public 才能用 GitHub Pages。公开的只有程序，客人和账目资料不在里面。）
2. 按 **uploading an existing file**，把解压后文件夹**里面**的全部文件和文件夹拖进去，按 **Commit changes**。
   `index.html` 必须在最外层。
3. 到 **Settings → Pages**，Source 选 **Deploy from a branch**，Branch 选 **main** 和 **/ (root)**，按 **Save**。
4. 等一两分钟，打开 `https://你的用户名.github.io/homestay/`。

到这里已经可以用了，但资料只存在一台设备。

## 第 2 步：开云端同步（约 10 分钟，只做一次）

用 Google 的 Firebase 免费方案（Spark），不需要信用卡。

1. 到 <https://console.firebase.google.com> 建立一个项目，Google Analytics 可以关掉。
2. **Authentication** → Get started → Sign-in method → 打开 **Email/Password**。
3. **Authentication → Users → Add user**：每位家人建一个账号（自己的电邮和一个长一点的密码）。
4. **Authentication → Settings → User actions**：取消 **Enable create (sign-up)**，这样外人不能自己注册账号。
5. **Firestore Database → Create database**：地点选 `asia-southeast1 (Singapore)`，选 **production mode**。
6. **Firestore → Rules**：删掉原本的内容，贴上本项目 `firestore.rules` 的全部内容，按 **Publish**。然后到 **Firestore → Data → Start collection**，名称填 `members`；每位家人建一个文件，**Document ID 填电邮（全部小写）**，加一个栏位 `name` 填名字。名单里没有的账号进不来；要停掉某人，删掉对方那个文件，再到 Authentication 停用账号。
7. **Project settings（齿轮）→ Your apps → `</>`**：随便取个名字，会得到一段 `const firebaseConfig = {...};`。
8. 在 GitHub 打开 `config.js`，按铅笔图标，用那段内容盖掉原本的 `const firebaseConfig = {...};`，保留最后一行 `export default firebaseConfig;`，然后 Commit。
9. 等一两分钟，打开 app → **设置 → 云端同步** → 登录。各人用自己的账号。看到「已同步到云端」就成功了。

> 建议先用两台设备各记一笔测试账，确认互相看得到，再开始记真正的资料。

## 第 3 步：装到每台设备

- **iPhone**：用 Safari 打开网址 → 分享 → 添加到主屏幕。**要从桌面图标打开后再登录**，Safari 和桌面图标的资料是分开的。
- **Android**：用 Chrome 打开 → 右上角三个点 → 安装应用。
- **Windows**：用 Edge 或 Chrome 打开 → 网址栏右边的安装图标。

## 第 4 步：不开 app 也会弹通知（约 15 分钟，只做一次，可以不做）

app 关掉以后自己不会动，所以要有一个小程序放在 Cloudflare，每 5 分钟看一次今天的订单，到时间就发通知。免费额度够用。

1. **Firebase → Authentication → Users → Add user**：建一个「提醒专用」账号，密码长一点。
2. **Firestore → members**：新增文件，Document ID 填那个电邮（全部小写），栏位 `name` 填 `提醒`。
3. 到 <https://dash.cloudflare.com> 注册并登录 → **Workers** → 新建一个 Worker → 编辑代码，全部换成 `cloudflare/worker.js` 的内容 → Deploy。
4. 那个 Worker 的 **Settings → Variables and Secrets**，加三个，类型都选 **Secret**：`FB_EMAIL`、`FB_PASSWORD`（第 1 步的账号）、`VAPID_KEY`（通知密钥，存在电脑的 `cloudflare-notify-key.txt`，**不要放上 GitHub**）。
5. **Settings → Triggers → Cron Triggers**：加 `*/5 * * * *`。
6. 每台设备：登录云端同步，再到 **设置 → 入住退房提醒** 打开。按「试一个通知」，关掉 app，10 分钟内会收到。

通知只写时间和房间，不写客人名字，内容有加密。小程序只读资料，不会改。iPhone 要 iOS 16.4 或以上，并且先添加到主屏幕。
密钥不见了就要重新做一把：公钥换进 `js/push.js` 和 `cloudflare/worker.js`，私钥换进 Cloudflare。

---

## 资料怎么保护

1. **本机**：每次按保存，确定写进设备才会显示「已保存」；写不进去会明确报错。填到一半的新订单也会留着。
2. **云端**：有网就自动上传，没网先记着，恢复后补传。右上角会显示真实状态。
3. **自动存档**：每台设备每天第一次打开时留一份，保留最近 14 份，可以还原。
4. **备份文件**：设置 → 备份与还原。建议每个月存一份到电脑或 Google Drive。
5. **回收站**：删除只是移走，不会真的消失。云端规则也禁止永久删除。

两个人同时改**同一笔**资料时，以后改的为准。收款是一笔一笔分开存的，两个人同时收款不会互相盖掉。

要注意：

- 不要在浏览器清除「网站数据」，那会清掉本机的资料（已同步的部分登录后会回来）。
- 知道全家共用密码的人就能看到全部资料。手机不见了，请到 Firebase 改密码。
- 备份文件没有加密，里面有客人电话。

## 免费额度

Firebase 免费方案每天可读 50,000 笔、写 20,000 笔，总共存 1 GB。家用远远用不到。
万一超过，当天会暂停同步，本机照常使用，隔天自动继续。

## 以后要改程序

不需要编译。改好文件上传，每台设备下次打开时会自动在后台下载，然后显示「有新版本」。
新增 `.js` 文件时，记得加进 `sw.js` 最上面的 `FILES` 清单，否则没网时打不开。

```
index.html          入口
config.js           云端设置（只有这个需要你填）
firestore.rules     云端安全规则
js/logic.js         算钱、日期、撞期、报表（纯计算）
js/db.js            本机数据库 IndexedDB
js/store.js         资料中心、回收站、存档
js/sync.js          同步引擎
js/cloud.js         和 Firebase 沟通；想换云端只改这里
js/push.js          登记这台设备的通知地址
cloudflare/worker.js 放在 Cloudflare 的小程序，到时间发通知
js/i18n.js          全部中英文文字
js/views/           每个画面
js/vendor/          Preact 11.3.0 + htm、Firebase 13.5.0（已放在本地，不依赖外部网站）
```

本机试跑：`npm start`，再打开 <http://localhost:8080>（需要 Python）。
测试：`npm test`（需要 Node 22 或以上，不用安装任何东西）。
