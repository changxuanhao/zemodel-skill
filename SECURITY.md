# Security

## 报告安全问题

请不要在公开 Issue 里贴 API Key、账号、提示词正文或完整请求日志。

优先使用 GitHub 的 [Security Advisories](https://github.com/changxuanhao/zemodel-skill/security/advisories/new) 私密报告。

## 密钥处理

- Key 只保存在 `~/.zemodel/config.json` 或 `ZEMODEL_API_KEY` 环境变量
- 配置文件权限为 `0600`
- CLI 不会回显完整 Key
- 如怀疑 Key 泄漏，请到 [择模密钥页](https://www.zemodel.cn/me#keys) 吊销并重建

## 数据边界

择模只接收提示词用于选型，不把提示词转发给模型厂商，也不代理模型调用。Skill 不会主动读取项目文件或环境变量中的其他密钥。