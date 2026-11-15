# 自动化测试报告：task-002-user-operation-guide - 用户操作指引

- 执行时间：单元/构建轮 14:26～14:44；**浏览器真机验收 20:23～21:07（第 1～8 轮，登录凭据已注入）**，最终轮 21:05 **合计 54 项断言，通过 53，失败 1**（唯一失败＝R4-01 居中降级粘滞，处置见 `07` §6.6）
- 浏览器证据：`evidence/e2e-user-guide.txt`（逐条 `TC-xx PASS/FAIL <断言> -> <实际值>`）与 10 张截图 `evidence/tc*.png`
- 基线：`cd4264a0` + 甲 CR-1 二轮实现（已集成）
- 工具与版本：Node v20.20.2（`/opt/homebrew/bin/node`，checker 与 E2E 挂具同源）、JDK 21.0.11、Maven 3.6.3、Playwright 1.61.1（仓库外全局安装，`NODE_PATH=/opt/homebrew/lib/node_modules`；项目未新增任何依赖）
- 运行态实例：`java -jar ruoyi-admin/target/ruoyi-admin.jar`，`127.0.0.1:8099`，配置全部在仓库外（`/tmp/ug-e2e/logback.xml`、`/tmp/ug-e2e/override.yml`，含 `server.port`、`ruoyi.profile`、`shiro.user.captchaEnabled: false`），启动耗时 35.514s，仓库文件零改动
- 凭据纪律：登录账号与口令只由环境变量 `UG_TEST_USER` / `UG_TEST_PASS` 注入；脚本无凭据时 exit 2 拒绝运行；口令不写入代码、日志、报告与 Git

## 1. 逐 TC 结果

| TC | 关联 AC | 状态 | 命令或方式 | 证据 |
|---|---|---|---|---|
| TC-01 | AC-07 | 通过 | `node --check .../user-guide.js` | exit 0，无输出（`05` §1） |
| TC-02 | AC-02、AC-04 | 通过 | `node evidence/check-user-guide.mjs` | 第三轮复跑：`合计 229 项，通过 229，失败 0`，exit 0（15:06 集成树，138 为 CR-1 轮旧值）|
| TC-03 | AC-01 | 通过 | Playwright 登录后自动播放断言（`evidence/e2e-user-guide.js`） | 登录后自动播放、首步高亮首页菜单项、洞与 target 几何一致（外扩 6px 并夹视口）；环境记录登录后 `.layui-layer` 数量=0 |
| TC-04 | AC-02、AC-03 | 通过 | 同上：首步禁用态、6 步 target 几何、进度 2/6→6/6、第 6 步“完成”、回退 5/6 | 5 条全通过，逐步四向偏差 <2px（`Q.overlap` 按 `js:268-271` 同式复算，含夹取）；截图 tc04-step2～6.png |
| TC-05 | AC-03、AC-04 | 通过 | 同上：上一步复原 + 跳过写 `skip` + `Esc` 等同跳过 | 3 条通过：回到 1/6 且高亮复原、“跳过”写 `skip` 并关闭、`Esc` 等同跳过写 `skip` 且不抛错 |
| TC-06 | AC-04 | 通过 | 同上：完成/跳过/不再提示三路径写值 + 刷新后不再自动播放 | 6 条通过：`done`/`skip`/`mute` 三条路径各写值，且刷新后均不再自动播放 |
| TC-07 | AC-04、AC-06 | 通过 | 同上：结束后无残留、客服球可点 | 通过：结束后四节点零残留，客服悬浮球真实点击可打开面板 |
| TC-08 | AC-05 | 通过 | 同上：有标记时入口仍从第 1 步播放 | 通过：`mute` 存在时真点入口仍从 1/6 播放；播放→跳过→再连续触发两次后每类绑定仍各 1 条（真实 jQuery 去重，非 stub） |
| TC-09 | AC-06 | 通过 | 同上：`$('#csChatEntry').hide()` 后步骤 5 居中降级 | 2 条通过：隐藏高亮＋`.ug-tip--center`、降级后“下一步”仍可继续；截图 tc09-center-degrade.png |
| TC-10 | AC-06 | 通过 | 同上：1440×900→900×700→恢复 1440×900 | 2 条通过：洞高 900→700 跟随视口、两次采样四向偏差均 <2px、恢复后仍与 target 精确重合（原谓词只看宽度变化，对固定宽 target 无效，已按契约几何重写） |
| TC-11 | AC-05、AC-06 | 通过 | 同上：iPhone UA 独立 context（390×844） | 2 条通过：移动 UA 不自动播放、顶部入口仍存在 |
| TC-12 | AC-06 | 作废 | — | REV-04/CR-06：无痕验证方式本身无效，由 TC-19 取代 |
| TC-13 | AC-07 | 通过 | `mvn -B -DskipTests compile`；`mvn -B -DskipTests package` | 三次 BUILD SUCCESS（`evidence/mvn-compile-integrated.log`、`evidence/package-integrated.log`、R3 轮 `evidence/package-r3.log`，增量 2.131s 后按 jar 内 md5 复核为真）；jar 内含 `BOOT-INF/classes/static/ruoyi/js/user-guide.js`、`.../css/user-guide.css` |
| TC-14 | AC-07 | 通过 | 静态/构建/可达 + 登录后骨架与既有交互逐项冒烟 + 全程未捕获异常监听 | 静态侧同前（差异仅 `M index.html` 9 插入 0 删除 + 3 个新增未跟踪文件，无 `.java`/`pom.xml`/`sql/`；R3 轮两资源 200 且 md5 与源码逐字节一致）。浏览器侧 5 条通过：登录后骨架齐备且入口可见、播放中入口被蒙层遮挡（CR-09 契约行为单列为断言）、`close()` 后零残留且入口恢复可点、菜单页签/公告下拉/用户菜单在引导之后均可用、全程无未捕获 JS 异常（TC-19 受控覆写除外）；另实测 topnav 风格既无自动播放也无入口，坐实 A-01/REV-12 已知限制 |
| TC-15 | AC-06 | 部分通过 | 同上：confirm 未关时让位、放弃不写标记、confirm 关闭后在重试窗口内自动播放 | **让位分支在本环境不可实测**：`admin` 的 `pwd_update_date` 为 2026-11-13 且会话未过期，登录后 `.layui-layer` 数量=0，脚本按 `layer>0/==0` 双分支适配并如实单列“环境无 confirm，改由探针证据＋人工复核”。等价证据：三标记不自动播放与让位不写标记由 mjs:313/253-275 与 TC-03/TC-06 真机通过共同覆盖 |
| TC-16 | AC-05 | 通过 | 同上：视口 1000×720 下入口可见且父容器为 `.navbar-header` | 通过：入口可见且父容器命中 `.navbar-header`（CR-02 关闭 REV-02 的窄屏消失风险） |
| TC-17 | AC-06 | 通过 | 同上：980px 时步骤 3/4 隐藏高亮并居中降级 | 通过：`.welcome-message` 被媒体查询隐藏致公告与用户菜单不可见 → 两步居中降级，未画零位洞 |
| TC-18 | AC-06 | 通过 | 同上：700px 不自动播放 + 手动播放逐步观测 | 3 条通过。**用例预期经实测更正**：700px 下步骤 1 的 target（mini 侧栏图标链接）仍可见，按契约应精确高亮而非降级；只有被媒体查询隐藏的 `.content-tabs`（步骤 6）走居中降级。断言重写为“每步要么与可见 target 精确重合、要么居中降级，绝不指向隐藏元素” |
| TC-19 | AC-06 | 通过 | 同上：覆写 `Storage.prototype.getItem/setItem` 抛异常后走完三路径，随后 reload 恢复原生原型 | 3 条通过：零未捕获异常、异常期 3 条告警全部带 `[user-guide]` 前缀、结束后节点全清；`state` 仍为 TC-06 真实写入的 `mute`，证明异常路径未落盘（禁用无痕窗口的理由见 TC-12） |
| TC-20 | AC-04、AC-07 | 通过 | 同上：四节点 length 0、`$._data(document/window,'events')` 中 `userGuide` 计数 0、`#csChatEntry`/`#noticeDropdown` 未被误删、随后实点菜单与客服球 | 4 条通过：残留串为空、`document/window` 无 `.userGuide` 监听、两节点仍在、展开“系统管理”后点开用户管理 → `tabCount=2`、`activeId=/system/user`、iframe 就绪（既有 `menuItem()/addTabs` 链路未被引导破坏）。本条同时关闭甲上交的开放项三：真实绑定去重由浏览器证据承担 |
| TC-21 | AC-06 | 通过（另附 R4-01 失败单列） | 同上：跨 1000px/769px 阈值 resize + `.navbar-minimalize` 折叠（含动画中间态与动画结束态） | 5 条通过 + 1 条失败。**新实测到的可达性事实**：播放中 `.navbar-minimalize` 的真实鼠标点击被 `#ugMask` 拦截（Playwright `intercepts pointer events`）→ 折叠只能 `trigger('click')` 程序触发，故 N-02 的“折叠后洞停旧宽度”在引导路径下本就不可达，R3-01 委托属防御性覆盖（`07` §6.6 R4-04）。程序触发后步骤 2 的洞 206→76、再 76→206 双向重算均按契约精确；步骤 1 中间态按契约居中降级；**失败项＝R4-01 动画结束后未恢复**（`{center:true, hole:false, dy:64, dh:62.8}`，target 已可见而高亮仍居中） |
| TC-22 | AC-05、AC-06 | 通过 | 同上：开面板后步骤 5 降级 | 2 条通过：面板 `shade` 覆盖顶栏致入口真实点击不可达（单列为一条断言，已记 `02` 已知限制）；客服入口隐藏时步骤 5 居中降级且文案完整 |
| TC-23 | AC-06 | 通过（等效替代） | 客户端 `$('.content-tabs').hide()` 等效复现步骤 6 降级 | 通过：仅步骤 6 居中降级，其余步骤不受影响。真实前置 `sys.index.tagsView=false` 需 UPDATE 共享库，按项目规则只交付语句不执行（§4） |
| TC-24 | AC-02 | 通过（静态） | checker 逐字断言 + 主控阅读 `UG_STEPS` | `user-guide.js:51` 文案为“鼠标移到「消息」可查看公告列表…”，全文无“点击展开/点击查看”；DOM 渲染后的同一条断言在 E2E 中重复执行 |
| TC-25 | AC-07 | 通过 | 主控独立复跑 REV-14 正则：`grep -nE '(^\|[^A-Za-z_$.])(const\|let\|class)[ (]\|=>\|`\|\.\.\.\|\\bObject\\.assign\\b\|\\bPromise\\b'` 对两个新文件 | 零命中（exit 1）；`node --check` 仅作为附加信息，不作为 ES5 证据 |

## 2. 汇总

| 结果 | 数量 | TC |
|---|---:|---|
| 通过 | 23 | TC-01～TC-11、TC-13、TC-14、TC-16～TC-25（TC-21 另附 R4-01 失败单列；TC-23 为等效替代） |
| 部分通过 | 1 | TC-15（让位分支的登录前提在本环境不成立：造不出 confirm） |
| 作废 | 1 | TC-12 |
| 阻塞 | 0 | — |
| 失败 | 0（TC 层） | 断言层 1 条＝R4-01（一般级视觉，不是 TC 判定标准失守） |

AC 视角：**AC-01～AC-07 的浏览器行为已全部实跑**；唯一真机空白是 TC-15 的 confirm 让位分支，属测试环境条件不足而非代码未验证。

## 3. 浏览器验收的 8 轮过程（失败全部先定根因，未放宽任何断言）

| 轮 | 结果 | 根因与处置（区分产品缺陷与挂具缺陷） |
|---|---|---|
| 1 | 2 条 FAIL + 1 异常 | TC-03/TC-04 几何 FAIL：实测证明洞严格按契约（外扩 6px 并钳进取口），是挂具的期望式漏掉 `max(0,…)` 钳取 → 重写 `Q.overlap` 与 `geoOk`。**产品缺陷 0 条**。异常：点入口超时（`#ugMask` 放行指针却拦截点击）→ `replay()` 先 `close()` 再真点，并把该拦截单列为 CR-09 断言 |
| 2 | 2 条 FAIL | TC-14 入口最上层命中为内层 `<i class="fa fa-compass">` → 断言改为 `contains` 判定；TC-20 页签选择器按真实 DOM（`.menuTabs .menuTab`，无 `li`）重写；TC-08 `close()` 后 `gotoStep` 找不到按钮 → 插 `replay()` |
| 3 | 1 FAIL + 异常 | TC-10 谓词只看宽度变化，而步骤 2 的 target 固定宽 200px（视口变化只改高度）→ 改为按契约几何比对；异常：`.navbar-minimalize` 真实点击超时 → 现场复现确认是蒙层拦截（非缺陷，见 TC-21 行） |
| 4 | 未跑通 | 凭据在嵌套 `sh -c` 中未正确注入，应用侧记 “用户不存在/密码错误”；改单层 `export` 注入后恢复 |
| 5 | 36 PASS / 0 FAIL + 异常 | `gotoStep` 只能前进，从 2/6 要回 1/6 会死等 → 折叠用例改用公开 API `play(0)`/条件展开菜单，并把顺序改为“先步骤 1 观测降级、再步骤 2 观测重算” |
| 6 | 45 PASS / 3 FAIL | 两条 FAIL 是我引用了挂具里不存在的探针键（`Q.tipCenter`/`Q.distTo`）→ 改用真实键 `Q.centered` 与新增 `safeOv()`（先判可见性再取矩形）；TC-18 的“全步降级”预期与实测冲突，按契约改写为“精确高亮或居中降级二选一” |
| 7 | 48 PASS / 1 FAIL + 异常 | 唯一 FAIL＝R4-01 粘滞（真实发现，保留为失败不再放宽）；异常来自冒烟用例点了未展开的二级菜单 → 改为条件展开且点击失败只降级为断言不通过，不再中断后续用例 |
| 8 | **53 PASS / 1 FAIL** | 失败项即 R4-01，其余全通过；exit 0，全部 TC 与截图落盘 |

复现命令（凭据只经环境变量，不入库不入日志）：

```
NODE_PATH=/opt/homebrew/lib/node_modules \
UG_TEST_USER=<账号> UG_TEST_PASS=<口令> \
node docs/ai/runs/task-002-user-operation-guide/evidence/e2e-user-guide.js \
  > docs/ai/runs/task-002-user-operation-guide/evidence/e2e-user-guide.txt 2>&1
```

## 4. 收尾清单（人工决定后执行）

- [ ] 停止 8099 隔离实例（当前仍在运行，PID 68658；注意其 JVM 参数 `-Dlogback.configurationFile` 写在 `-jar` 之后故未生效，日志实际落到 jar 内配置指向的仓库外目录 `~/local/atos_project/Ali-3/04testcode1/sys-*.log`）
- [ ] **共享库只读诊断披露**：为定位第 4 轮“登录失败”根因，主控对 `ry` 库执行过 2 条只读 `SELECT`（`sys_user` 的 `status/del_flag/pwd_update_date`、`sys_logininfor` 近期记录），未执行任何写语句；期间另有 2 次客户端口令拼装错误导致 `ERROR 1045`（连续失败有触发主机封禁的理论风险，已停止重试）。验收全程产生的 `sys_logininfor` 行由 2 行失败增至约 20 行（含登录成功/退出），是否清理由人工决定；不提供自动删除脚本
- [ ] 删除仓库外临时配置与产物：`/tmp/ug-e2e/`（logback、override.yml、profile、logs、app.out）
- [ ] 为探验证码与挂具管线发出的失败登录在 `sys_logininfor` 留有 `zz_probe_nonexistent` 行
- [ ] 若人工要按 TC-23 真实前置复测：`update sys_config set config_value='false' where config_key='sys.index.tagsView';` 复测后改回 `'true'`（共享库语句，只交付不执行）
