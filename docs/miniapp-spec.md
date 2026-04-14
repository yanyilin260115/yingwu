# 鹦鹉乐园 - 微信小程序技术规划

> 项目名称：鹦鹉乐园小程序
> 目标用户：18-45岁鹦鹉爱好者
> 部署环境：腾讯云 + 微信生态
> 创建日期：2026-04-07

---

## 一、小程序概述

微信小程序版"鹦鹉乐园"，与 Web 端共享后端 API，提供移动端原生体验。利用微信生态优势（微信登录、分享、订阅消息、实时通信），降低用户使用门槛。

### 与 Web 端的关系
- **后端共享**：API / Socket.IO / 数据库 / COS 完全共用
- **前端独立**：小程序使用原生开发框架（或 Taro/UniApp 跨端方案）
- **功能一致**：百科、论坛、社交、聊天四大模块全覆盖
- **体验差异**：利用微信原生能力（扫码、分享、订阅通知、录音等）增强体验

---

## 二、技术栈

### 方案对比

| 方案 | 优点 | 缺点 | 推荐度 |
|------|------|------|--------|
| **Taro 3 (React)** | 与 Web 端共享 React 组件逻辑；可编译到微信/支付宝/H5 | 部分原生能力需适配 | ⭐⭐⭐⭐⭐ |
| UniApp (Vue) | 跨端能力强；插件生态好 | 与 Web 端技术栈不一致（Vue vs React）| ⭐⭐⭐ |
| 微信原生开发 | 性能最优；完整原生能力 | 无法复用 Web 代码；开发效率较低 | ⭐⭐⭐ |

### 推荐方案：Taro 3 + React + TypeScript

| 技术 | 用途 |
|------|------|
| **Taro 3** | 跨端框架（主编译微信小程序） |
| **React + TypeScript** | 与 Web 端保持技术栈一致 |
| **NutUI（京东 Taro 组件库）** | 移动端 UI 组件 |
| **Taro.connectSocket** | WebSocket 实时通信 |
| **tRPC Client** | 类型安全 API 调用（与 Web 共享类型） |
| **微信 SDK** | 登录、支付、分享、订阅消息、录音 |

---

## 三、系统架构

```
┌─────────────────────────────┐
│      微信小程序客户端         │
│  Taro 3 + React + TypeScript│
└──────────┬──────────────────┘
           │ HTTPS / WSS
┌──────────▼──────────────────┐
│    腾讯云 API Gateway        │
│    (与 Web 端共用后端)        │
├──────────────────────────────┤
│  Next.js API  │  Socket.IO   │
├──────────────┼───────────────┤
│  PostgreSQL  │   Redis       │
├──────────────┴───────────────┤
│        腾讯云 COS + CDN      │
└──────────────────────────────┘
```

---

## 四、页面结构 & 导航设计

### TabBar（底部导航）

| Tab | 图标 | 页面 | 说明 |
|-----|------|------|------|
| 首页 | 🏠 | /pages/index | 推荐内容、热门百科、社区动态 |
| 百科 | 📚 | /pages/encyclopedia | 鹦鹉品种分类浏览 |
| 论坛 | 💬 | /pages/forum | 社区帖子列表 |
| 消息 | 📩 | /pages/message | 聊天列表 + 通知 |
| 我的 | 👤 | /pages/profile | 个人中心 |

### 页面路由

```
pages/
├── index/              # 首页
├── encyclopedia/
│   ├── index           # 百科列表
│   └── detail          # 品种详情
├── forum/
│   ├── index           # 论坛首页
│   ├── section         # 板块帖子列表
│   ├── detail          # 帖子详情
│   └── create          # 发帖
├── message/
│   ├── index           # 消息列表（聊天+通知）
│   ├── chat            # 聊天对话
│   └── group-chat      # 群聊
├── profile/
│   ├── index           # 个人中心
│   ├── edit            # 编辑资料
│   ├── my-birds        # 我的鹦鹉
│   ├── friends         # 好友列表
│   └── settings        # 设置
├── user/               # 他人主页
├── search/             # 搜索
└── auth/               # 登录（微信授权）
```

---

## 五、微信生态能力利用

| 能力 | 用途 |
|------|------|
| **微信登录** | 一键授权登录，无需手机号验证 |
| **分享到聊天/朋友圈** | 百科条目、帖子可直接分享 |
| **订阅消息** | 帖子回复通知、好友申请通知、审核结果通知 |
| **wx.getRecorderManager** | 聊天语音录制 |
| **wx.chooseMedia** | 选择图片/视频上传 |
| **wx.saveImageToPhotosAlbum** | 保存图片到相册 |
| **wx.previewImage** | 原生图片预览 |
| **wx.scanCode** | 扫码添加好友 |
| **实时通信（WebSocket）** | 聊天消息实时推送 |

---

## 六、功能模块（小程序适配）

### 6.1 首页
- 顶部搜索栏
- 轮播 Banner（公告/活动）
- 热门鹦鹉推荐（横向滑动卡片）
- 论坛精选帖子 Feed
- 新手入门引导卡片

### 6.2 百科模块
- 分类 Tab（全部/小型/中型/大型）
- 品种卡片网格（封面+名称+简要信息）
- 详情页：信息卡 + 图集滑动 + 视频播放 + 富文本内容
- 搜索：支持拼音/别名模糊搜索

### 6.3 论坛模块
- 板块横向滚动选择
- 帖子 Feed 流（下拉刷新/上拉加载）
- 发帖：富文本编辑（简化版）+ 图片/视频选择
- 帖子详情：内容 + 回复列表
- 操作：点赞、收藏、分享、举报

### 6.4 消息模块
- 分 Tab：聊天 / 通知
- 聊天列表（私聊+群聊，未读计数）
- 聊天对话页：
  - 文本消息
  - 图片消息（拍照/相册选择）
  - 语音消息（长按录音）
  - 消息引用回复
  - 消息撤回
- 群聊管理（成员、群名、群公告）
- 通知列表（点赞、回复、系统通知）

### 6.5 个人中心
- 微信头像+昵称
- 数据统计（帖子/好友/获赞/贡献）
- 我的鹦鹉（展示/添加）
- 我的帖子/收藏/历史
- 好友管理
- 设置（隐私/黑名单/关于）

---

## 七、小程序目录结构

```
miniapp/
├── src/
│   ├── app.config.ts           # Taro 应用配置
│   ├── app.tsx                  # 应用入口
│   ├── app.scss
│   ├── pages/
│   │   ├── index/              # 首页 Tab
│   │   │   ├── index.tsx
│   │   │   └── index.scss
│   │   ├── encyclopedia/       # 百科 Tab
│   │   │   ├── index.tsx       # 列表
│   │   │   ├── detail.tsx      # 详情
│   │   │   └── index.scss
│   │   ├── forum/              # 论坛 Tab
│   │   │   ├── index.tsx       # 帖子列表
│   │   │   ├── detail.tsx      # 帖子详情
│   │   │   ├── create.tsx      # 发帖
│   │   │   └── index.scss
│   │   ├── message/            # 消息 Tab
│   │   │   ├── index.tsx       # 消息列表
│   │   │   ├── chat.tsx        # 聊天页
│   │   │   ├── group-chat.tsx  # 群聊页
│   │   │   └── index.scss
│   │   ├── profile/            # 我的 Tab
│   │   │   ├── index.tsx
│   │   │   ├── edit.tsx
│   │   │   ├── friends.tsx
│   │   │   ├── my-birds.tsx
│   │   │   └── index.scss
│   │   ├── user/               # 用户主页
│   │   │   └── index.tsx
│   │   └── search/             # 搜索
│   │       └── index.tsx
│   ├── components/             # 通用组件
│   │   ├── NavBar/             # 自定义导航栏
│   │   ├── PostCard/           # 帖子卡片
│   │   ├── SpeciesCard/        # 鹦鹉品种卡片
│   │   ├── ChatBubble/         # 聊天气泡
│   │   ├── VoiceMessage/       # 语音消息
│   │   ├── ImagePicker/        # 图片选择
│   │   └── Empty/              # 空状态
│   ├── hooks/                  # 自定义 Hooks
│   │   ├── useAuth.ts
│   │   ├── useSocket.ts
│   │   ├── useUpload.ts
│   │   └── usePagination.ts
│   ├── services/               # API 服务
│   │   ├── api.ts              # tRPC 客户端
│   │   ├── auth.ts
│   │   ├── encyclopedia.ts
│   │   ├── forum.ts
│   │   ├── social.ts
│   │   └── upload.ts
│   ├── store/                  # 状态管理
│   │   ├── index.ts
│   │   ├── user.ts
│   │   └── message.ts
│   ├── utils/                  # 工具函数
│   │   ├── request.ts
│   │   ├── socket.ts
│   │   ├── format.ts
│   │   └── constants.ts
│   └── assets/                 # 静态资源
│       ├── icons/
│       └── images/
├── config/
│   ├── dev.ts
│   ├── prod.ts
│   └── index.ts
├── project.config.json         # 微信小程序项目配置
├── package.json
├── tsconfig.json
└── babel.config.js
```

---

## 八、开发阶段规划

### 阶段 0：环境搭建（第1周）
- [ ] Taro 项目初始化 + TypeScript 配置
- [ ] NutUI 组件库接入
- [ ] 后端 API 对接设置（tRPC Client）
- [ ] 微信登录流程
- [ ] WebSocket 连接封装

### 阶段 1：核心页面（第2-4周）
- [ ] TabBar 5个主页面框架
- [ ] 首页（Banner + 推荐 + Feed）
- [ ] 百科列表 + 百科详情
- [ ] 论坛列表 + 帖子详情
- [ ] 发帖功能（图片/视频选择上传）
- [ ] 个人中心基础

### 阶段 2：社交功能（第5-7周）
- [ ] 聊天列表 + 私聊（文本/图片）
- [ ] 语音消息（录音 + 播放）
- [ ] 群聊功能
- [ ] 好友系统
- [ ] 通知列表
- [ ] 订阅消息

### 阶段 3：优化上线（第8-10周）
- [ ] 分享功能（百科/帖子/聊天分享卡片）
- [ ] 扫码加好友
- [ ] 性能优化（骨架屏、虚拟列表、图片懒加载）
- [ ] 审核 & 上线

---

## 九、注意事项

### 小程序审核要点
1. **内容安全**：接入微信内容安全 API（文本/图片检测），UGC 内容需审核
2. **隐私协议**：明确数据收集与使用说明
3. **ICP 备案**：域名需已完成备案
4. **服务器域名**：需在小程序后台配置合法域名
5. **用户协议**：需有完整的用户协议和隐私政策

### 技术注意事项
1. 小程序包大小限制（主包 2MB，分包 20MB 总计），注意分包加载
2. WebSocket 连接数限制（同时只能有 1 个 WebSocket 连接）
3. 图片/视频上传走 COS 直传（预签名 URL），避免后端压力
4. 聊天消息需本地缓存（wx.setStorage），减少 API 请求
