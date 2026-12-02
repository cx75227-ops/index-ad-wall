# 索引 · 广告卡片墙

一个独立站：前台是广告卡片墙，点击卡片跳转并计数；后台可以上架、编辑、删除、排序条目。Node.js + Express + JSON 文件存储，零原生依赖。

## 本地运行

```bash
npm install
npm start
```

打开 http://localhost:3000 看前台，http://localhost:3000/admin 进后台（默认密码 `change-me-2026`）。

正式使用前，务必设置环境变量改掉密码：

```bash
ADMIN_PASSWORD=你的强密码 SESSION_SECRET=一段随机字符串 npm start
```

## 目录结构

```
server.js          服务入口 + API 路由
lib/store.js       数据层：JSON 原子读写、种子数据、统计
lib/auth.js        登录签名 cookie、失败次数限制
public/            前台 + 后台静态资源
data/ads.json      广告数据（运行时自动生成，已加入 .gitignore）
```

## API

公开：
- `GET /api/ads` —— 上架条目列表
- `POST /api/ads/:id/click` —— 记录一次点击

管理（需登录 cookie）：
- `POST /api/admin/login` / `POST /api/admin/logout` / `GET /api/admin/session`
- `GET /api/admin/ads` —— 全部条目 + 统计
- `POST /api/admin/ads` —— 新增
- `PUT /api/admin/ads/:id` —— 编辑（含上下架）
- `DELETE /api/admin/ads/:id` —— 删除
- `GET /api/admin/export` —— 导出 JSON 备份
- `POST /api/admin/import` —— 从 JSON 恢复

## 部署

服务监听 `PORT` 环境变量（默认 3000），绑定 `0.0.0.0`。任何能跑 Node.js 的托管环境都可以直接 `npm start`。

数据存在 `data/ads.json`。容器化部署时把 `data/` 挂成持久卷，否则重启后数据会回到种子内容。后台的"导出备份"可以下载全量 JSON，"导入"可恢复。
