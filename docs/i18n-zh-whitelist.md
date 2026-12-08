# zh-CN 技术专名白名单

中文界面里，品牌名、第三方平台的字段名、密钥/令牌等**技术专名**保留英文原文，不做意译。
`test/zh-admin.test.js` 会扫描 `locales/zh-CN.json` 的全部值：任何不在本白名单内的拉丁字母词都会让测试失败。
新增英文词必须先在本文档登记并加入测试中的 `ZH_LATIN_WHITELIST`。

匹配规则：大小写不敏感；`{n}`、`{name}`、`{time}`、`{hint}`、`{{1}}` 等占位符不参与扫描。

## 品牌与平台

| 词 | 说明 |
| --- | --- |
| WhatsApp、WhatsApp Business、Cloud、API | 平台与官方产品名 |
| Telegram、BotFather、newbot、Start | Telegram 及 @BotFather 命令/按钮原文 |
| Meta、Business、System、users、Manager、Message、templates | Meta/WhatsApp Manager 后台路径原文 |
| Stripe、Developers、API keys、checkout.session.completed、sk_live_、sk_test_ | Stripe 控制台路径、webhook 事件与密钥前缀 |
| Paymob、Settings、Payment、integrations | Paymob 控制台路径原文 |
| Google、Excel、Instagram、TikTok、Hostinger、iPhone | 第三方产品名 |
| Dukkan | 产品名 |
| WELCOME10 | 示例优惠码 |
| SMTP、HMAC、URL、CSV | 协议/格式缩写 |
| EGP、SAR、USD | 货币代码示例 |

## 连接页技术字段（Gate 明确保留）

| 词 | 说明 |
| --- | --- |
| token | 机器人/访问令牌（如“机器人 token”） |
| Integration ID、integration、integration ID | 支付集成 ID |
| Phone、number、Phone number ID | WhatsApp 电话号码 ID 字段 |
| Access、Access token | WhatsApp 访问令牌字段 |
| Public、key、keys、secret | Public key / 密钥字段 |
| Webhook、webhook | Webhook 签名密钥 |
| ID | 通用字段 ID |
| code、Setup、SETUP_CODE | 服务器日志中的 “Setup code” 行与环境变量名 |
| settings | 第三方后台路径原文（Business settings） |
| developers.facebook.com | 官方开发者域名 |
| access | Access token 字段 |

## 规则

1. 中文说明文字必须翻译；只有上表登记的专名可以保留英文。
2. 白名单词出现在中文句子里时，大小写按平台原文（如 WhatsApp、BotFather）。
3. 新增第三方平台或字段时，同时更新本表与 `test/zh-admin.test.js` 的 `ZH_LATIN_WHITELIST`。
