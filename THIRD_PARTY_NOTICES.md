# 第三方致谢与许可声明 / Third-Party Notices

## 1. byJoey/warp-masque-actions（上游原创）

- 仓库：<https://github.com/byJoey/warp-masque-actions>
- 作者：byJoey
- 许可：**MIT + NO CLAUDE License (MITNC-1.0)**，`SPDX-License-Identifier: LicenseRef-MITNC-1.0`
- Copyright (c) 2026 byjoey

本项目的协议流程与整体思路源自该项目，并基于其社区衍生版本（`new-warp-masque-actions`）的单文件 Worker 方案进行了独立重构（合并双脚本、模块化、全新界面、安全加固与新增功能）。按上游许可要求，本工程继续沿用并流播（flow-down）MITNC-1.0 的署名条款与 NO CLAUDE 排除条款，并附加非商业使用条款，详见 [`LICENSE`](./LICENSE)。

```
MIT + NO CLAUDE License (MITNC-1.0)
SPDX-License-Identifier: LicenseRef-MITNC-1.0

Copyright (c) 2026 byjoey

完整原文见上游仓库 LICENSE 文件：
https://github.com/byJoey/warp-masque-actions/blob/main/LICENSE
```

## 2. 运行时引用的公开接口与开源资源

本项目不内嵌以下资源，仅在客户端配置中按需引用其公开地址：

| 资源 | 用途 | 地址 |
| --- | --- | --- |
| MetaCubeX/meta-rules-dat | MRS 二进制规则集（GeoSite） | <https://github.com/MetaCubeX/meta-rules-dat> |
| Koolson/Qure | 策略组图标集（PNG） | <https://github.com/Koolson/Qure> |
| mihomo (Clash Meta) | 目标客户端，MASQUE 出站支持 | <https://github.com/MetaCubeX/mihomo> |
| Cloudflare WARP / Opera 免费 VPN | 被配置的第三方服务，本项目与其无任何关联 | — |

以上资源的权利归各自权利人所有，本项目与其无隶属、合作或背书关系。