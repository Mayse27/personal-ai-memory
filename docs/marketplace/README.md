# DSH 插件市场同步约定

插件市场条目由上游 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 维护。我们只改自己的条目，不改生成后的 README 或其他插件的文件。

- 本仓 `docs/marketplace/personalai-dsh-entry.yml` 与上游 `data/plugins/Mayse27__personal-ai-memory--packages-personalai-dsh.yml` 保持同源。
- `tarball` 必须指向该版本不可变的 `https://github.com/Mayse27/personal-ai-memory/releases/download/v<版本>/personalai-dsh.tgz`（当前条目 `v1.2.1`），不能写 `releases/latest/download/...`。`/latest/` 的字节会随版本改变，与 pnpm 锁里的旧 `sha512` 冲突，导致用户更新其它插件时整轮完整性校验失败。
- 版本无关的 `personalai-dsh.tgz` 只留作历史兼容，不再用于市场条目或已安装依赖。每次发稳定版都上传带版本号命名的包与校验文件，把本仓条目改到新版本 URL，再向上游提 PR 同步同一个 `tarball` 地址；仓库里的旧版本包永久保留，不重传、不覆盖。
- PR 合并且上游站点、目录重建后，市场才会拿到新版，不能把本仓推送或 PR 已创建当成已经生效。验收要确认线上条目是目标版本 URL，实际下载包的版本、SHA-256 与该版本 Release 一致；若市场仍展示旧版，先查缓存与镜像，别把旧包当成新包测试。
