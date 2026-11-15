# 交付报告：task-002-user-operation-guide - 用户操作指引

- 交付时间：2026-11-15 21:07；状态为**环节 4 真机验收完成、按人工授权合并至 master**
- 集成候选：分支 `xubin/task-001-integration-3`（基线 `cd4264a0`）；文件清单见"变更清单"
- 门禁状态：G1 已确认；**G2 达标**（`05` §6）；**G3 通过**（`07` §7.3：浏览器真机 54 项断言 53 通过，TC 层 0 失败）；G4 由人工授权合并（本次仅本地合并，未推送远端）

## AC → DEV → 代码 → TC → 结果

行号为**第三轮集成后**（`user-guide.js` 394 行、`user-guide.css` 52 行、`index.html` +9）的真实行号。断言位置逐条对 `evidence/check-user-guide.mjs`（229 项）复核；R3-03 已把 N-03 指出的渲染层盲区补为 28 条断言，其鉴别力由主控自注变异验证（`05` §6.1）。仍标"仅浏览器"的项目不得读作已验证。

| AC | DEV | 实际代码位置 | TC | 最近一次结果 | 证据（`check-user-guide.mjs` 简称 mjs） |
|---|---|---|---|---|---|
| AC-01 登录后自动播放且不重复 | DEV-01/02/03 | `user-guide.js:327-351`（`ugAuto`/`ugAutoAttempt` 让位重试）、`:360-366`（`ugPlay`）、`:368-376`（`ugFinish` 白名单）、`index.html:581-585`（ready 接线） | TC-03、TC-20 | 单元级**通过** 229/229（15:06 集成树复跑）：三标记不自动播放 mjs:313、让位/重试/放弃不写标记 mjs:253-275、存储异常仍只播一次 mjs:369-372；真机首登时序**仅浏览器**（阻塞于凭据） | `05` §6、`06` §3 |
| AC-02 六步顺序高亮且 target 准确 | DEV-01/02/04 | `user-guide.js:34-71`（`UG_STEPS`，步骤 2 = `nav.navbar-static-side`）、`:208-218`（`ugRender`）、`:251-278`（`ugLocate`）、`:195-199`（折叠委托重算） | TC-02、TC-04、TC-21 | target/title/text/placement 逐字 24 条 mjs:87-94 + 字段非空 mjs:104**通过**；R3-03 后**逐步推进与几何重算已有渲染层断言**（mjs:389-414 驱动四处理器、mjs:455-477 折叠后按 76px 重算）；真机挖孔观感与 metismenu 展开尺寸**仅浏览器** | `05` §6/§6.1、`07` §6.1 |
| AC-03 每步文案可读、可跳过 | DEV-01 | `user-guide.js:34-71`（文案）、`:164-186`（`ugBindNodes` 四按钮）、`user-guide.css:21-35`（气泡） | TC-05、TC-06、TC-15～TC-17 | 悬停表述双向 mjs:95-96、Esc 等同跳过并写 `skip` mjs:333**通过**；R3-03 补齐按钮落盘：跳过写 `skip`、不再提示写 `mute`、末步"完成"写 `done`（mjs:389-414），变异"去首步 disabled"命中 1 条；气泡视觉**仅浏览器** | `05` §6.1 M-D、`04` TC-15～TC-17 |
| AC-04 进度显示与前后步可回退 | DEV-01 | `user-guide.js:208-229`（进度 `n/6`、`ugDisable` 首步禁用、末步改文案）、`:281-308`（`ugTipXY` 五向四夹取） | TC-05、TC-07、TC-18 | `finish(mode)` mjs:351、非法 mode 不落盘 mjs:355、`play(index)` 落步 mjs:363、`ugTipXY` 13 条 mjs:478-502**通过**；R3-03 补：进度 `n/6` 全步、第 1 步 `disabled` + `ug-btn--disabled`、第 2 步解除、上一步不越界（mjs:390-397）；真机回退观感**仅浏览器** | `05` §6/§6.1 |
| AC-05 顶部入口可手动重播 | DEV-01/03 | `index.html:200`（`.navbar-header` 内第二个 `<a>`）、`user-guide.css:8-10`（`.ug-entry` 透明底白字 + `rgba(0,0,0,.1)` hover）、`user-guide.js:319`（`.userGuideEntry` 独立命名空间）、`:378-385`（`ugClose`） | TC-08、TC-22、TC-24 | 入口位置 5 条 mjs:142-146、有标记时仍从第 1 步播放 mjs:340、close 后重播重新绑 Esc mjs:341**通过**；原恒真项已删，代之以 init 环境下的 `[AC-05] close 不摘入口绑定` + 命名空间整段匹配反例（mjs:633/634/637）；R3-04 配色为声明值精确断言（mjs:196-201，变异改回实色命中 1）；五皮肤观感与真实点击**仅浏览器** | `05` §6.1/§6.2、`07` §6.1 |
| AC-06 target 不可用时安全降级 | DEV-01/02/04 | `user-guide.js:232-248`（`ugTargetRect` 三重判定）、`:258-263`（隐藏高亮 + `.ug-tip--center` 居中降级）、`:26`+`:122-129`（769 闸门与 `$.common.isMobile()` 口径） | TC-09、TC-10、TC-19、TC-21、TC-23 | 五路不可用判定 mjs:293-305、769/768/移动 UA mjs:280-287、resize+scroll+折叠同源监听 mjs:326**通过**；R3-03 补降级 DOM 分支：`hole.hide()`、`.ug-tip--center` addClass、清 left/top、蒙层补 `ug-mask--dim`（mjs:434-452）；**R4-01 残留**：折叠瞬间 target 处于 `fadeIn` 隐藏态 → 居中降级会粘滞到换步/滚动，判定标准已写入 `06` TC-21 | `05` §6、`07` §6.3 |
| AC-07 不破坏既有功能与构建 | DEV-03 | `index.html:17`、`:200`、`:533`、`:581-585`（4 处纯新增）；新增文件不参与既有脚本执行 | TC-01、TC-11～TC-14、TC-25 | **通过**：三轮 `mvn compile`/`package` BUILD SUCCESS（R3 轮 `package-r3.log`，2.131s 增量已按 jar 内 md5 复核为真）、jar 与运行态两资源 md5 与源码逐字节一致（11919/3179 字节）、未登录 `/index` 仍 302；mjs:128-136（共用 `index.js` 未被污染、`?v=4.8.3`、无账号/域名/后端请求/非法落盘、ES5 零命中）、:147-151（ready 块与加载顺序未变）、:157-165（CSS 前缀、无 z-index、wrapper 不建上下文不裁切） | `05` §6/§6.3、`06` TC-13/TC-14/TC-25 |

补充：TC-12 作废（前提被 REV-15 更正推翻），TC-25 属越界面守卫（无 `.java`/SQL/`ShiroConfig` 改动）已通过。

## 变更清单

| 文件 | 类型 | 原因 |
|---|---|---|
| `ruoyi-admin/src/main/resources/static/ruoyi/js/user-guide.js` | 新增（394 行） | 引导状态机、步骤契约、蒙层定位、自动播放让位闸门、侧栏折叠重算委托、私有存储读写与降级 |
| `ruoyi-admin/src/main/resources/static/ruoyi/css/user-guide.css` | 新增（52 行） | `.ug-entry` 入口外观、蒙层/高亮框/气泡样式与居中降级态 |
| `ruoyi-admin/src/main/resources/templates/index.html` | 修改（+9 −0，4 处纯新增） | 引入 css/js（均带 `?v=4.8.3`）、顶栏入口、ready 回调中 `init()`+`auto()` |
| `docs/ai/runs/task-002-user-operation-guide/**` | 新增（治理与挂具） | 00～08 追踪文档、契约修订、单测/自动化/审查证据、`check-user-guide.mjs`、`e2e-user-guide.js` |

无后端 Java、无 SQL、无配置、无依赖变更（`02` 范围红线，已由 TC-25 与 `git status` 双向核对）。

## 已验证 / 未验证 / 剩余风险

- 已验证（真实执行，见上表证据列）：契约静态一致性 + 渲染层 + 定位纯函数共 **229/229**（15:06 集成树复跑）；断言鉴别力由主控**自注 5 处变异**验证（删折叠委托 7 失败、删 close 取消重试 3 失败、改气泡层级 3 失败、去首步禁用 1 失败、wrapper 加 `overflow:hidden` 1 失败，全部被捕获，注入后按 md5 还原）；ES5 双口径（checker 正则 + 独立 `grep -E` 零命中）；三轮 `mvn compile`/`package` BUILD SUCCESS 与 jar 内三文件 md5 MATCH；隔离实例（R3 jar，34.566s 启动）两资源 200 且 md5 与源码逐字节一致、未登录 `/index` 仍 302；挂具自身可用（无凭据 exit 2、不存在账号 dry-run 走通登录链 exit 3）。另补关乙遗留的一项静态未验证：入口图标字形确在打包字体内——`static/fonts/fontawesome-webfont.svg` 有 `glyph-name="compass" unicode="&#xf14e;"`，`fontawesome-webfont.ttf` 的 post 表命中 `compass` 1 次（对照已用图标 `lock` 亦存在），与 `font-awesome.min.css` 的 `\f14e` 三处一致。
- 已补验证（环节 4 真机，21:05 第 8 轮）：AC-01～AC-06 全部浏览器行为——自动播放与三标记不重播、6 步逐洞几何（四向偏差 <2px）、三路径落盘与刷新、跳过/Esc/完成、结束后零残留与零监听（真实 jQuery `$._data`）、入口重播与绑定去重、`Storage` 抛异常降级、769/980/1000/700 各阈值降级、移动 UA 不自动播放、`fadeIn` 中间态与折叠重算、topnav 无入口（已知限制坐实）、既有页签/公告/客服/菜单冒烟、全程无未捕获异常。
- 仍未验证：TC-15 的 confirm 让位分支（本环境 `admin` 登录后 `.layui-layer` 数量=0，造不出首登改密弹窗；等价证据为单元级 mjs:313/253-275 与 TC-03/TC-06 真机）；五种皮肤下的入口与气泡**主观观感**（结构/声明值已断言，无人 visually 判定）；真机 resize 流畅度（N-06：480ms 内多次重算未观察到掉帧，但未做帧率测量）；配额耗尽与隐私模式原生语义（以控制台覆写抛异常等效替代）。
- 剩余风险：①**R4-01（真机已确认成立）**：折叠后步骤 1 的居中降级无限期粘滞（实测 `center:true, hole:false` 而 target 可见、偏差 64px），一般级视觉；最小修法为折叠委托内追加单次 `setTimeout(ugLocate, 600)`，属 R3 不做清单，本次按人工"先合并"指示未改码，建议另开缺陷单；②手动重播不避让模态弹窗——遮罩本身已阻止该次点击，实际不可达（`07` §2 E）；③静音态（`mute`）在 topnav 风格下无解除入口（`02` 已知限制①）；④R3-07 采用项目 UA 口径后，纯血鸿蒙手机判为桌面，但 769 宽度闸门独立生效故真机不会自动播放（`07` §6.3 R4-02）；⑤验收环境以仓库外配置关闭验证码，与默认部署不同，引用结论需随实例披露；⑥resize/scroll 重算无节流（N-06，真机未见明显掉帧但未测帧率）；⑦**R4-04**：引导播放期间折叠按钮被自身蒙层拦截（CR-09 设计后果），故 R3-01 委托属防御性覆盖、正常路径触发不到（`07` §7.2）。

## 回滚说明

删除 `static/ruoyi/js/user-guide.js`、`static/ruoyi/css/user-guide.css`，还原 `templates/index.html` 的 4 处新增（`git apply -R docs/ai/runs/task-002-user-operation-guide/evidence/index-html.patch` 可逐字节回退）；无数据库与配置变更需回滚。

## 待人工决定

1. **R4-01 是否接受**：真机已确认粘滞成立（一般级视觉）。人工 21:0x 选择"先合并"，因此本次合并**包含**该已知限制；如需修，最小改动一处 `setTimeout`，建议另开任务。
2. **G4**：人工授权"直接合并到主控分支"→ 已在 `xubin/task-001-integration-3` 提交并 `--ff-only` 合并进本地 `master`；**未推送远端、未部署**。
3. 是否投入登录后 E2E：需要提供测试账号（仅经环境变量注入，不入库不入日志），命令见 `06` §3。
4. 收尾清理：8099 隔离实例仍在运行（`/tmp/ug-e2e/`，仓库外）；探测期间向共享库 `sys_logininfor` 写入 2 行登录失败记录，是否清理由人工决定（`06` §4）。
5. 是否为 `index-topnav.html` 与移动端补做引导（会升级为大型任务并重新分期）。
