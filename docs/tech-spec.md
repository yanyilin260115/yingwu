# 鹦鹉乐园 - 技术规划文档

> 项目名称：鹦鹉乐园（YingwuPark）
> 目标用户：18-45岁鹦鹉爱好者
> 部署环境：腾讯云
> 创建日期：2026-04-07

---

## 一、项目概述

一个面向鹦鹉爱好者的综合性社区网站，提供鹦鹉百科知识、社区论坛交流、好友社交聊天等功能。界面风格年轻化、活泼，以绿色/橙色为主色调，体现鹦鹉的活力与自然感。

### 核心功能
1. **鹦鹉百科** - 合法饲养鹦鹉的分类介绍、习性、图片、视频
2. **社区论坛** - 发帖、回复、点赞、分类板块
3. **社交系统** - 好友、私聊/群聊（文本/图片/语音）、消息通知
4. **用户系统** - 注册登录、个人主页、权限管理
5. **协作编辑** - 百科内容多人编辑 + 审核流

---

## 二、技术栈

### 前端
| 技术 | 用途 |
|------|------|
| Next.js 15 (App Router) | 框架，SSR/SSG |
| TypeScript | 类型安全 |
| Tailwind CSS 4 | 样式系统 |
| Radix UI + shadcn/ui | 组件库 |
| Tiptap | 富文本编辑器（百科/论坛）|
| Socket.IO Client | 实时聊天 |
| Framer Motion | 动画效果 |
| React Hook Form + Zod | 表单验证 |

### 后端
| 技术 | 用途 |
|------|------|
| Next.js Route Handlers | API 层 |
| tRPC | 类型安全的 API 调用 |
| Prisma | ORM / 数据库操作 |
| Socket.IO Server | 实时通信服务 |
| Auth.js (NextAuth) | 认证鉴权 |
| Sharp | 图片处理 |
| FFmpeg (可选) | 音视频处理 |

### 基础设施（腾讯云）
| 服务 | 用途 |
|------|------|
| CVM / 轻量应用服务器 | 应用部署 |
| 云数据库 PostgreSQL | 主数据库 |
| 云数据库 Redis | 缓存/会话/消息队列 |
| 对象存储 COS | 图片/视频/语音存储 |
| CDN | 静态资源加速 |
| 云直播/点播（可选） | 视频转码/HLS |
| SSL 证书 | HTTPS |
| 域名 | 网站域名 |

---

## 三、系统架构

```
┌─────────────────────────────────────────────────────┐
│                     客户端 (浏览器)                    │
│   Next.js SSR/CSR  +  Socket.IO Client              │
└──────────────┬──────────────────┬────────────────────┘
               │ HTTPS            │ WSS
┌──────────────▼──────────────────▼────────────────────┐
│                   Nginx (反向代理)                     │
└──────────────┬──────────────────┬────────────────────┘
               │                  │
┌──────────────▼───────┐  ┌───────▼────────────────────┐
│  Next.js App Server  │  │  Socket.IO Server          │
│  (API + SSR + tRPC)  │  │  (聊天/通知/在线状态)        │
└──────────┬───────────┘  └───────┬────────────────────┘
           │                      │
     ┌─────▼──────────────────────▼─────┐
     │           Redis                   │
     │  (缓存 / 会话 / Socket适配器)      │
     └─────────────┬────────────────────┘
                   │
     ┌─────────────▼────────────────────┐
     │         PostgreSQL                │
     │  (用户/百科/论坛/社交/消息)        │
     └──────────────────────────────────┘

     ┌──────────────────────────────────┐
     │       腾讯云 COS + CDN           │
     │  (图片/视频/语音/附件存储)         │
     └──────────────────────────────────┘
```

---

## 四、数据库设计

### 4.1 用户与权限

```sql
-- 用户表
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255) UNIQUE,
  phone         VARCHAR(20) UNIQUE,
  password_hash VARCHAR(255),
  status        VARCHAR(20) DEFAULT 'active', -- active/banned/deleted
  role          VARCHAR(20) DEFAULT 'user',   -- user/editor/moderator/admin
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- 用户资料
CREATE TABLE user_profiles (
  user_id    UUID PRIMARY KEY REFERENCES users(id),
  nickname   VARCHAR(50) NOT NULL,
  avatar_url VARCHAR(500),
  bio        TEXT,
  location   VARCHAR(100),
  birth_date DATE,
  gender     VARCHAR(10),
  level      INT DEFAULT 1,
  exp        INT DEFAULT 0
);
```

### 4.2 鹦鹉百科

```sql
-- 百科分类
CREATE TABLE species_categories (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  slug        VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  icon_url    VARCHAR(500),
  sort_order  INT DEFAULT 0,
  parent_id   INT REFERENCES species_categories(id)
);

-- 百科条目
CREATE TABLE species_entries (
  id              SERIAL PRIMARY KEY,
  category_id     INT REFERENCES species_categories(id),
  name            VARCHAR(200) NOT NULL,
  aliases         VARCHAR(500),        -- 别名，逗号分隔
  scientific_name VARCHAR(200),        -- 学名
  summary         TEXT,                -- 简介
  content         JSONB,               -- Tiptap JSON 富文本
  body_length     VARCHAR(50),         -- 体长
  lifespan        VARCHAR(50),         -- 寿命
  noise_level     INT,                 -- 噪音等级 1-5
  interaction     INT,                 -- 互动性 1-5
  difficulty      INT,                 -- 饲养难度 1-5
  cover_url       VARCHAR(500),        -- 封面图
  status          VARCHAR(20) DEFAULT 'draft', -- draft/pending/published/archived
  author_id       UUID REFERENCES users(id),
  reviewer_id     UUID REFERENCES users(id),
  published_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- 百科媒体
CREATE TABLE species_media (
  id          SERIAL PRIMARY KEY,
  entry_id    INT REFERENCES species_entries(id) ON DELETE CASCADE,
  type        VARCHAR(20) NOT NULL,    -- image/video
  url         VARCHAR(500) NOT NULL,
  cover_url   VARCHAR(500),            -- 视频封面
  caption     VARCHAR(500),
  sort_order  INT DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- 内容版本（协作编辑历史）
CREATE TABLE content_revisions (
  id          SERIAL PRIMARY KEY,
  entry_id    INT REFERENCES species_entries(id) ON DELETE CASCADE,
  content     JSONB NOT NULL,
  editor_id   UUID REFERENCES users(id),
  change_note VARCHAR(500),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- 审核记录
CREATE TABLE review_records (
  id          SERIAL PRIMARY KEY,
  entry_id    INT REFERENCES species_entries(id),
  reviewer_id UUID REFERENCES users(id),
  action      VARCHAR(20) NOT NULL, -- approve/reject/request_changes
  comment     TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
```

### 4.3 论坛

```sql
-- 板块
CREATE TABLE forum_sections (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  slug        VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  icon        VARCHAR(50),
  sort_order  INT DEFAULT 0,
  post_count  INT DEFAULT 0
);

-- 帖子
CREATE TABLE forum_posts (
  id          SERIAL PRIMARY KEY,
  section_id  INT REFERENCES forum_sections(id),
  author_id   UUID REFERENCES users(id),
  title       VARCHAR(300) NOT NULL,
  content     JSONB NOT NULL,         -- Tiptap JSON
  status      VARCHAR(20) DEFAULT 'active', -- active/hidden/deleted
  is_pinned   BOOLEAN DEFAULT FALSE,
  is_featured BOOLEAN DEFAULT FALSE,
  view_count  INT DEFAULT 0,
  like_count  INT DEFAULT 0,
  reply_count INT DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- 回复
CREATE TABLE forum_replies (
  id              SERIAL PRIMARY KEY,
  post_id         INT REFERENCES forum_posts(id) ON DELETE CASCADE,
  author_id       UUID REFERENCES users(id),
  content         JSONB NOT NULL,
  parent_reply_id INT REFERENCES forum_replies(id),  -- 支持楼中楼
  like_count      INT DEFAULT 0,
  status          VARCHAR(20) DEFAULT 'active',
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- 点赞（帖子+回复通用）
CREATE TABLE likes (
  id          SERIAL PRIMARY KEY,
  user_id     UUID REFERENCES users(id),
  target_type VARCHAR(20) NOT NULL,  -- post/reply
  target_id   INT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, target_type, target_id)
);
```

### 4.4 社交系统

```sql
-- 好友申请
CREATE TABLE friend_requests (
  id           SERIAL PRIMARY KEY,
  from_user_id UUID REFERENCES users(id),
  to_user_id   UUID REFERENCES users(id),
  message      VARCHAR(500),
  status       VARCHAR(20) DEFAULT 'pending', -- pending/accepted/rejected
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(from_user_id, to_user_id)
);

-- 好友关系
CREATE TABLE friendships (
  id         SERIAL PRIMARY KEY,
  user_id_1  UUID REFERENCES users(id),
  user_id_2  UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id_1, user_id_2),
  CHECK(user_id_1 < user_id_2)  -- 保证唯一性
);

-- 黑名单
CREATE TABLE user_blocks (
  id              SERIAL PRIMARY KEY,
  blocker_id      UUID REFERENCES users(id),
  blocked_user_id UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(blocker_id, blocked_user_id)
);

-- 会话
CREATE TABLE conversations (
  id            SERIAL PRIMARY KEY,
  type          VARCHAR(20) NOT NULL,  -- dm/group
  name          VARCHAR(200),          -- 群聊名称
  avatar_url    VARCHAR(500),          -- 群头像
  owner_id      UUID REFERENCES users(id),
  last_message_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- 会话成员
CREATE TABLE conversation_members (
  id              SERIAL PRIMARY KEY,
  conversation_id INT REFERENCES conversations(id) ON DELETE CASCADE,
  user_id         UUID REFERENCES users(id),
  role            VARCHAR(20) DEFAULT 'member', -- owner/admin/member
  nickname        VARCHAR(50),
  last_read_at    TIMESTAMPTZ,
  joined_at       TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(conversation_id, user_id)
);

-- 消息
CREATE TABLE messages (
  id              SERIAL PRIMARY KEY,
  conversation_id INT REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id       UUID REFERENCES users(id),
  type            VARCHAR(20) NOT NULL,  -- text/image/voice/system
  content         TEXT,                   -- 文本内容
  media_url       VARCHAR(500),           -- 图片/语音URL
  media_meta      JSONB,                  -- 媒体元数据(宽高/时长等)
  reply_to_id     INT REFERENCES messages(id),  -- 引用回复
  is_recalled     BOOLEAN DEFAULT FALSE,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- 通知
CREATE TABLE notifications (
  id          SERIAL PRIMARY KEY,
  user_id     UUID REFERENCES users(id),
  type        VARCHAR(50) NOT NULL,  -- new_reply/new_like/friend_request/new_message/review_result
  title       VARCHAR(200),
  content     TEXT,
  payload     JSONB,                 -- 额外数据(跳转链接等)
  is_read     BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
```

### 4.5 通用

```sql
-- 文件上传记录
CREATE TABLE uploads (
  id          SERIAL PRIMARY KEY,
  user_id     UUID REFERENCES users(id),
  object_key  VARCHAR(500) NOT NULL,
  url         VARCHAR(500) NOT NULL,
  mime_type   VARCHAR(100),
  file_size   BIGINT,
  status      VARCHAR(20) DEFAULT 'active',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 五、功能模块详细设计

### 5.1 鹦鹉百科模块

#### 前台功能
- 分类浏览：按分类（小型/中型/大型）或标签筛选
- 条目详情：基础信息卡片 + 富文本内容 + 图集 + 视频
- 搜索：PostgreSQL 全文检索（后续可升级 Meilisearch）
- 评分指标可视化：噪音/互动性/饲养难度星级展示

#### 协作编辑 + 审核流
- **编辑权限**：editor 及以上角色可编辑
- **审核流程**：
  1. 编辑者提交编辑 → 状态变为 `pending`
  2. 自动保存编辑历史到 `content_revisions`
  3. 审核者（moderator/admin）审核：通过/驳回/要求修改
  4. 通过后状态变为 `published`，驳回附带原因
- **版本对比**：支持查看历史版本 diff

### 5.2 论坛模块

#### 板块设置（建议初始板块）
- 📢 公告通知
- 🐦 养鸟经验
- ❓ 新手求助
- 📸 晒鸟日常
- 🏥 健康医疗
- 🛒 用品推荐
- 💬 闲聊灌水

#### 核心功能
- 发帖：富文本 + 图片/视频上传
- 回复：支持楼中楼（嵌套回复）
- 点赞：帖子/回复均可点赞
- 排序：最新发布、最多回复、最多点赞
- 搜索：帖子标题 + 内容搜索
- 管理：置顶/精华/隐藏/删除

### 5.3 社交模块

#### 好友系统
- 搜索用户、发送好友申请（附带验证消息）
- 同意/拒绝申请
- 好友列表、在线状态显示
- 黑名单管理

#### 实时聊天
- **私聊 (DM)**：1对1 对话
- **群聊 (Group)**：创建群、邀请、管理员
- **消息类型**：
  - 文本消息
  - 图片消息（预览 + 原图，通过 COS 存储）
  - 语音消息（前端录音 → COS → 播放）
  - 系统消息（入群/退群/撤回通知等）
- **特性**：
  - 消息引用回复
  - 消息撤回（2分钟内）
  - 已读状态（私聊显示已读，群聊显示已读人数）
  - 历史消息分页加载
  - 未读计数 badge

#### 通知系统
- 帖子/回复/点赞通知
- 好友申请通知
- 新消息提醒
- 审核结果通知
- 站内通知中心 + 顶部红点

### 5.4 用户系统

#### 注册登录
- 手机号/邮箱 + 验证码登录
- 微信扫码登录（可选，腾讯云环境方便接入）
- 密码登录（备选）

#### 个人主页
- 头像 + 昵称 + 简介 + 等级
- 发帖记录、回复记录
- 收藏帖子
- 我的鹦鹉（展示自己养的鹦鹉信息，可选）

#### 权限角色
| 角色 | 权限 |
|------|------|
| user | 发帖、回复、点赞、聊天 |
| editor | + 编辑百科（需审核） |
| moderator | + 审核百科、管理论坛帖子 |
| admin | + 全部管理权限 |

---

## 六、项目目录结构

```
yingwu/
├── apps/
│   └── web/                    # Next.js 主应用
│       ├── app/                # App Router 路由
│       │   ├── (auth)/         # 登录/注册页
│       │   ├── (main)/         # 主站页面
│       │   │   ├── page.tsx              # 首页
│       │   │   ├── encyclopedia/         # 百科
│       │   │   │   ├── page.tsx          # 百科列表
│       │   │   │   └── [slug]/page.tsx   # 百科详情
│       │   │   ├── forum/                # 论坛
│       │   │   │   ├── page.tsx          # 论坛首页
│       │   │   │   ├── [section]/page.tsx # 板块
│       │   │   │   └── post/[id]/page.tsx # 帖子详情
│       │   │   ├── chat/                 # 聊天
│       │   │   │   └── page.tsx
│       │   │   ├── friends/              # 好友
│       │   │   │   └── page.tsx
│       │   │   ├── notifications/        # 通知
│       │   │   │   └── page.tsx
│       │   │   └── profile/              # 个人主页
│       │   │       └── [id]/page.tsx
│       │   ├── admin/                    # 管理后台
│       │   │   ├── encyclopedia/         # 百科管理/审核
│       │   │   ├── forum/                # 论坛管理
│       │   │   └── users/                # 用户管理
│       │   ├── api/                      # API 路由
│       │   │   └── trpc/[trpc]/route.ts
│       │   └── layout.tsx
│       ├── components/                   # 通用组件
│       │   ├── ui/                       # shadcn/ui 组件
│       │   ├── layout/                   # 布局组件
│       │   └── shared/                   # 业务通用组件
│       ├── features/                     # 功能模块组件
│       │   ├── encyclopedia/
│       │   ├── forum/
│       │   ├── social/
│       │   └── user/
│       ├── hooks/                        # 自定义 Hooks
│       ├── lib/                          # 工具库
│       │   ├── auth.ts
│       │   ├── trpc.ts
│       │   ├── upload.ts
│       │   └── socket.ts
│       ├── styles/
│       │   └── globals.css
│       ├── public/
│       ├── next.config.ts
│       ├── tailwind.config.ts
│       └── tsconfig.json
├── packages/
│   ├── db/                              # 数据库包
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   └── index.ts
│   └── shared/                          # 共享类型/校验
│       ├── types/
│       └── validators/
├── services/
│   └── realtime/                        # Socket.IO 独立服务
│       ├── src/
│       │   ├── index.ts
│       │   ├── handlers/
│       │   │   ├── chat.ts
│       │   │   ├── notification.ts
│       │   │   └── presence.ts
│       │   └── middleware/
│       └── package.json
├── infra/                               # 部署相关
│   ├── docker/
│   │   ├── Dockerfile.web
│   │   ├── Dockerfile.realtime
│   │   └── docker-compose.yml
│   ├── nginx/
│   │   └── nginx.conf
│   └── scripts/
│       └── deploy.sh
├── docs/                                # 文档
│   ├── tech-spec.md                     # 本文档
│   └── api-design.md
├── package.json
├── pnpm-workspace.yaml
├── .env.example
└── README.md
```

---

## 七、开发阶段规划

### 阶段 0：基础设施搭建（第1周）
- [x] 技术方案确定
- [ ] 项目脚手架初始化（Next.js + Tailwind + shadcn/ui）
- [ ] Prisma schema + 数据库迁移
- [ ] Auth.js 认证接入
- [ ] 腾讯云 COS 上传对接
- [ ] Socket.IO 服务基础搭建
- [ ] Docker 开发环境

### 阶段 1：MVP - 百科 + 论坛（第2-4周）
- [ ] 首页设计与实现
- [ ] 百科分类列表页
- [ ] 百科条目详情页（含图集/视频）
- [ ] 百科搜索
- [ ] 论坛板块列表
- [ ] 论坛发帖（富文本+图片上传）
- [ ] 论坛回复（含楼中楼）
- [ ] 点赞功能
- [ ] 用户注册/登录/个人主页
- [ ] 最小管理后台（百科录入、帖子管理）

### 阶段 2：协作编辑 + 审核（第5-6周）
- [ ] 百科多人编辑功能
- [ ] 审核流程（提交→审核→发布/驳回）
- [ ] 版本历史与 diff 对比
- [ ] 通知系统（站内通知）

### 阶段 3：社交 + 聊天（第7-9周）
- [ ] 好友系统（申请/列表/黑名单）
- [ ] 私聊（文本/图片/语音）
- [ ] 群聊功能
- [ ] 消息撤回/引用/已读
- [ ] 在线状态
- [ ] 未读消息 badge

### 阶段 4：优化 + 上线（第10-12周）
- [ ] UI/UX 优化与动效
- [ ] 性能优化（SSG/ISR、懒加载、图片优化）
- [ ] 搜索升级（Meilisearch，可选）
- [ ] 举报/内容审核/风控
- [ ] 腾讯云部署上线
- [ ] 域名备案 + SSL

---

## 八、UI 设计风格指南

### 品牌色
- **主色**：翠绿 `#10B981`（自然/活力）
- **辅助色**：暖橙 `#F97316`（活泼/趣味）
- **强调色**：天蓝 `#3B82F6`（信任/科技）
- **背景色**：米白 `#FAFAF5` / 淡灰 `#F3F4F6`
- **文字色**：深灰 `#1F2937` / 中灰 `#6B7280`

### 设计原则
1. **年轻活泼**：圆角卡片、渐变色块、微动效
2. **信息清晰**：卡片化布局、清晰的视觉层级
3. **沉浸体验**：大图展示、视频自动预览
4. **移动优先**：响应式设计，手机端体验优先

---

## 九、合法鹦鹉种类参考

> ⚠️ 以下仅供百科内容参考，实际合法性请以最新《国家重点保护野生动物名录》及地方林草部门规定为准。网站应设合规提示。

### 常见家养鹦鹉
| 名称 | 学名 | 体长 | 寿命 | 饲养难度 |
|------|------|------|------|---------|
| 虎皮鹦鹉 | Melopsittacus undulatus | 18cm | 5-8年 | ⭐ |
| 玄凤鹦鹉 | Nymphicus hollandicus | 30cm | 15-20年 | ⭐⭐ |
| 桃面牡丹鹦鹉 | Agapornis roseicollis | 15cm | 10-15年 | ⭐⭐ |
| 黄领牡丹鹦鹉 | Agapornis personatus | 14cm | 10-15年 | ⭐⭐ |
| 费氏牡丹鹦鹉 | Agapornis fischeri | 14cm | 10-15年 | ⭐⭐ |

> 注：购买时应确认来源合法（人工繁育、有检疫证明），不得捕捉、买卖野生鹦鹉。
