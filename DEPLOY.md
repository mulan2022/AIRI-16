# AIRI-16 部署与全站人格统计配置指南（GitHub Pages + Supabase）

全程免费、零服务器维护，约 3 分钟即可上线，支持：
- 结果页实时展示 **「全站已有 N 人完成测试 · 仅 X% 与你同型」** 与 16 型分布图
- 16 型图鉴页自动标注每个原型的全站占比
- 后台随时查看所有匿名统计数据、一键导出 CSV

---

## 第一步：配置 Supabase 免费数据库（约 1 分钟）

1. 打开 [https://supabase.com](https://supabase.com)，使用 GitHub 账号登录，点击 **New project** 新建一个项目（区域建议选 `Singapore` 或 `Northeast Asia (Tokyo)`，国内访问更稳）。
2. 项目创建完成后，点击左侧菜单 **SQL Editor** → **New query**。
3. 打开本目录下的 `supabase-setup.sql`，全选复制并粘贴进 SQL Editor，点击右下角 **Run**（看到 `Success. No rows returned` 即建表成功）。
4. 点击左侧 **Project Settings**（左下角齿轮）→ **API**（或 **Data API / API Keys**）：
   - 复制 **Project URL**（形如 `https://xxxxxx.supabase.co`）
   - 复制 **Publishable key**（或旧版页面的 `anon` `public` key）
5. 打开本目录下的 `js/config.js`，将上面两个值填入引号中并保存：

```js
window.AIRI_CONFIG = {
  SUPABASE_URL: 'https://你的项目ID.supabase.co',
  SUPABASE_ANON_KEY: '你的Publishable或anon_key'
};
```

> 安全说明：`supabase-setup.sql` 已开启行级安全策略（RLS），前端仅允许匿名写入单条测试结果与调用聚合统计函数，无法读取他人的单条原始记录，也不会收集任何 IP、账号或个人隐私。

---

## 第二步：推送到 GitHub 并开启 GitHub Pages（约 2 分钟）

1. 在 GitHub 上新建一个公开仓库（例如命名为 `airi-16`），**不要**勾选 README / .gitignore（保持空仓库）。
2. 在本文件夹打开终端（PowerShell），执行以下命令（把 `<你的用户名>` 和 `<仓库名>` 换成你的）：

```powershell
git init
git add .
git commit -m "Launch AIRI-16 test with live stats"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

3. 回到 GitHub 仓库页面：
   - 点击顶部 **Settings** → 左侧 **Pages**
   - 在 **Build and deployment → Source** 选 `Deploy from a branch`
   - **Branch** 选 `main`、目录选 `/ (root)`，点击 **Save**
4. 等待约 1 分钟刷新页面，顶部会出现你的公开网址：
   `https://<你的用户名>.github.io/<仓库名>/`

---

## 第三步：随时查看统计数据与导出 CSV

在 Supabase 后台左侧点击 **Table Editor → `airi16_submissions`**：
- 可实时查看每一份匿名提交（`core_code`、`family`、`su_code`、`lc_code`、六轴百分比、标签、哲学电车选项）
- 点击右上角 **Export → Export to CSV** 即可导出做数据分析。
- 也可以在 **SQL Editor** 里直接运行统计查询，例如按 16 型人数排序：

```sql
select core_code, count(*) as users
from public.airi16_submissions
group by core_code
order by users desc;
```
