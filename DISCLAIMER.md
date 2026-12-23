# 免责声明 / Disclaimer

**最后更新：2026-12-23**

## 中文

1. **用途声明**：本项目（“Opera over WARP · MASQUE 订阅生成器”，含源码、构建产物 `_worker.js`、文档与界面）仅为技术学习与研究之目的，用于演示如何生成 mihomo / Clash 兼容的配置文件。本项目不提供、不托管、不运营任何 VPN、代理、隧道、节点或网络接入服务。
2. **无关联声明**：本项目与 Opera 公司、Cloudflare, Inc.、MetaCubeX 或任何其他第三方均无隶属、合作、授权或背书关系。所有商标、服务名称归其各自权利人所有。
3. **合规义务**：使用者应自行了解并遵守所在国家或地区的法律法规、网络服务条款及出口管制规定。使用者应自行承担因使用、修改、分发本项目而产生的全部责任。作者不鼓励、不支持、不授权任何违反法律法规或第三方服务条款的用途。
4. **按现状提供**：本项目按“现状”提供，不附带任何明示或默示的保证，包括但不限于适销性、特定用途适用性与不侵权。作者不对配置正确性、连通性、稳定性、安全性、数据完整性或服务可用性作任何承诺。
5. **风险自担**：使用本项目可能违反相关第三方服务的条款，或导致账号、设备、网络访问受限。由此产生的一切后果（包括但不限于服务中断、数据丢失、账号封禁、法律纠纷）由使用者自行承担，作者不承担任何责任。
6. **禁止商用**：未经作者明确书面许可，不得将本项目或其衍生作品用于商业用途，包括但不限于销售、付费托管、捆绑商业产品、引流变现或以本项目名义提供有偿服务。
7. **安全提示**：管理面板的访问密码与订阅 Token 等同于凭据，请妥善保管；因凭据泄露导致的一切损失由使用者自行承担。
8. **权利主张**：如权利人认为本项目内容侵犯其合法权益，请联系作者并提供相关证明材料，作者将在核实后及时处理。
9. **架构边界**：本项目仅生成订阅配置文本，不中继、不转发、不托管任何用户流量；部署后的 Worker 不参与订阅者的网络通信。作者不建议也不支持将本项目与"在 Cloudflare Workers 内直接转发流量"的代理类项目部署在同一 Cloudflare 账号下——此类用法可能违反 Cloudflare 服务条款（包括但不限于禁止使用其服务提供 VPN 或类似代理服务、禁止将流量导向非 Cloudflare 分配的 IP），并可能导致整个账号被暂停。由此产生的一切后果由使用者自行承担。

## English

1. **Purpose.** This project (the "Opera over WARP · MASQUE subscription generator", including its source code, the built artifact `_worker.js`, documentation and user interface) is provided solely for technical study and research, to demonstrate how mihomo/Clash-compatible configuration files can be generated. This project does not provide, host or operate any VPN, proxy, tunnel, node or network access service.
2. **No affiliation.** This project is not affiliated with, endorsed by, sponsored by or authorized by Opera, Cloudflare, Inc., MetaCubeX, or any other third party. All trademarks and service names are the property of their respective owners.
3. **Compliance.** Users are solely responsible for understanding and complying with the laws and regulations, terms of service and export-control rules applicable in their jurisdiction. Users bear full responsibility for any use, modification or distribution of this project. The author does not encourage, support or authorize any use that violates any law or third-party terms of service.
4. **Provided "as is".** This project is provided "as is", without warranty of any kind, express or implied, including but not limited to merchantability, fitness for a particular purpose and non-infringement. The author makes no representation or warranty regarding correctness, connectivity, stability, security, data integrity or availability.
5. **Assumption of risk.** Use of this project may violate the terms of relevant third-party services or result in restrictions on accounts, devices or network access. All consequences (including but not limited to service interruption, data loss, account suspension or legal disputes) are borne solely by the user, and the author assumes no liability.
6. **No commercial use.** Without the author's express written permission, this project and any derivative work may not be used for commercial purposes, including but not limited to sale, paid hosting, bundling with commercial products, monetization, or offering paid services under this project's name.
7. **Security notice.** The management password and subscription tokens are credentials; keep them confidential. Any loss resulting from leaked credentials is borne solely by the user.
8. **Rights claims.** Rights holders who believe content in this project infringes their rights may contact the author with supporting documentation; the author will review and act promptly.
9. **Architectural boundary.** This project only generates subscription configuration text. It does not relay, forward or host any user traffic; the deployed Worker does not participate in subscribers' network communication. The author does not recommend or support deploying this project in the same Cloudflare account as proxy projects that relay traffic directly inside Cloudflare Workers — such use may violate Cloudflare's Terms of Service (including the prohibition on using the Services to provide a VPN or other similar proxy services and on routing traffic to IP addresses not assigned by Cloudflare), and may result in suspension of the entire account. All consequences are borne solely by the user.