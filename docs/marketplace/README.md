# DSH 插件市场同步约定

插件市场条目由上游 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 维护。我们只改自己的条目，不改生成后的 README 或其他插件的文件。

- 本仓 `docs/marketplace/personalai-dsh-entry.yml` 与上游 `data/plugins/Mayse27__personal-ai-memory--packages-personalai-dsh.yml` 保持同源。
- 安装地址固定为 `https://github.com/Mayse27/personal-ai-memory/releases/latest/download/personalai-dsh.tgz`。每个稳定 GitHub Release 必须上传名为 `personalai-dsh.tgz` 的版本无关资产，且不能把该 Release 标为 prerelease。`latest/download/` 里不要放带版本号的文件名。
- 每次发 GitHub 稳定版，同时检查市场条目的地址与描述；有变更就在上游提 PR。PR 合并且上游站点、目录重建后，市场才会拿到新版，不能把本仓推送或 PR 已创建当成已经生效。
- 验收要看线上插件页/目录里的版本与实际下载安装包的版本、摘要；若市场仍展示旧版，先查缓存与镜像，别把旧包当成新包测试。
