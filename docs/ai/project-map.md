# 老项目项目地图：RuoYi

- 仓库路径：`/Users/xubin/orca/workspaces/RuoYi/task-001-integration-2`
- 默认分支：`master`（当前工作分支 `xubin/task-001-integration-2`）
- 最后核对日期：2026-11-15
- 核对基线：`96cddb98`（chore: 接入 AI 多智能体开发规范）
- 扫描范围：根 pom + 6 个模块的构建文件、应用配置、Shiro 链、Thymeleaf 框架页、`system/notice` 全栈样例、公共注解与工具、`sql/ry_20260319.sql`

## 1. 系统概览与技术栈

| 结论 | 证据路径 | 状态 |
|---|---|---|
| 单仓多模块 Maven 项目 `ruoyi` 4.8.3，聚合 6 个模块 | `pom.xml:15`、`pom.xml` `<modules>` | 已确认 |
| 服务端渲染单体：Spring Boot + Spring MVC + Thymeleaf + Shiro + MyBatis（非 RuoYi-Vue 前后端分离版） | `pom.xml:20`（spring-boot 4.1.2）、`ruoyi-admin/src/main/resources/templates/`、`ShiroConfig.java` | 已确认 |
| Java 语言级别 17，实际运行 JDK 21.0.11，Maven 3.6.3 | `pom.xml:18`、`java -version`、`mvn -v` | 已确认 |
| 数据库 MySQL（Druid 连接池，主库 `ry`），从库默认关闭 | `ruoyi-admin/src/main/resources/application-druid.yml`、`pom.xml`（druid-spring-boot-4-starter） | 已确认 |
| 权限框架 Shiro 3.0.1，页面级 `@RequiresPermissions` + Thymeleaf `shiro` 方言 | `pom.xml:21`、`SysNoticeController.java`、`thymeleaf-extras-shiro` | 已确认 |
| JSON 库为 fastjson2 2.0.66，仅 6 处 java 引用 | `pom.xml:28`、`grep -rl com.alibaba.fastjson2` | 已确认 |
| 无前端构建链（无 `package.json`/node_modules），静态资源直接托管 | 根目录与各模块 `find package.json` 结果为空、`ruoyi-admin/src/main/resources/static/` | 已确认 |
| 无任何测试代码与测试依赖（无 `src/test`，pom 无 `junit`/`starter-test`） | `find -name "*Test.java"` 空、`ls ruoyi-admin/src ruoyi-system/src` 仅 `main`、`grep test pom.xml` 空 | 已确认 |

## 2. 模块边界与依赖

| 模块 | 职责 | 入口 | 上游/下游 | 证据路径 |
|---|---|---|---|---|
| `ruoyi-common` | 注解、常量、基础域模型、工具（Shiro/HTTP/字符串/分页）、XSS 与脱敏 | `com.ruoyi.common.*` | 下游：无（最底层） | `ruoyi-common/src/main/java/com/ruoyi/common/` |
| `ruoyi-system` | 系统域实体、Mapper、MyBatis XML、Service 实现 | `com.ruoyi.system.{domain,mapper,service}` | 上游 common；下游 framework | `ruoyi-system/src/main/java/com/ruoyi/system/` |
| `ruoyi-framework` | 全局配置（Shiro/MyBatis/Druid/Filter/i18n）、切面（Log/DataScope）、Realm、拦截器 | `com.ruoyi.framework.config` | 上游 system；下游 admin | `ruoyi-framework/src/main/java/com/ruoyi/framework/` |
| `ruoyi-admin` | Web 层：Controller、Thymeleaf 模板、静态资源、启动类与 yml | `com.ruoyi.web.controller`、`src/main/resources` | 上游 framework | `ruoyi-admin/src/main/java/com/ruoyi/web/` |
| `ruoyi-quartz` | 定时任务 | `com.ruoyi.quartz` | 被 admin 依赖 | `ruoyi-quartz/pom.xml` |
| `ruoyi-generator` | 代码生成 | `com.ruoyi.generator` | 被 admin 依赖 | `ruoyi-generator/pom.xml` |

新功能落点约定：领域/服务在 `ruoyi-system`，Web 控制器与页面在 `ruoyi-admin`，全局过滤器/切面配置在 `ruoyi-framework`。

## 3. 前端结构

- 框架与构建：Thymeleaf 服务端模板 + jQuery 3.7.1 + Bootstrap 3.4.1 + layui/layer 3.7.0 + bootstrap-table 1.24.1，无打包步骤，静态资源带 `?v=4.8.3` 版本参数。
- 布局：`templates/index.html`（530 行）是登录后唯一框架页，业务页面在内容 iframe 内加载；`index-topnav.html`、`main.html`、`main_v1.html` 为首页内容/皮肤变体。
- 公共片段：`templates/include.html` 定义 `header(title)` 与 `footer` 两个通用片段，`footer` 统一注入 jQuery、bootstrap-table、layer、`common.js`、`ry-ui.js` —— 页面级新增 JS 组件应优先通过新片段或页面内脚本引入，不改 `footer` 全局顺序。
- 表格/弹窗约定：`ruoyi-admin/src/main/resources/static/ruoyi/js/ry-ui.js` 提供 `$.table.init`、`$.operate`、`$.modal` 等；`common.js` 提供全局工具。
- 已验证的“侧滑面板”复用样例：`templates/index.html` 顶部公告面板用 `top.layer.open({type:2, offset:'r', area:['600px','100%']})` 打开 iframe 页，并在 `end` 回调清理悬浮关闭按钮。
- 关键证据：`templates/include.html`、`templates/index.html`、`static/ruoyi/js/ry-ui.js`、`static/ruoyi/js/common.js`。

## 4. 后端结构

- 框架与启动入口：`ruoyi-admin/src/main/java/com/ruoyi/RuoYiApplication.java`，`server.port=80`，`context-path=/`。
- 路由/控制器：`@Controller` 返回模板名（`prefix + "/xxx"`），数据接口用 `@PostMapping("/list")` + `@ResponseBody` 返回 `TableDataInfo`，写操作返回 `AjaxResult`；基类 `BaseController` 提供 `startPage()`、`getDataTable()`、`success()`、`error()`、`toAjax()`、`getLoginName()`。
- 服务和数据访问：接口 `I*Service` + `impl` 实现，MyBatis XML 位于 `ruoyi-system/src/main/resources/mapper/system/*Mapper.xml`，`mapperLocations: classpath*:mapper/**/*Mapper.xml`，`typeAliasesPackage: com.ruoyi.**.domain`（XML 里实体直接写 `SysNotice` 短名）。
- 中间件与错误处理：`LogAspect` 把带 `@Log` 的方法写入 `sys_oper_log`；`DataScopeAspect` 处理数据权限；`XssFilter` 通过 `urlPatterns` 配置生效；`DemoModeAspect` 限制演示环境写操作。
- 关键证据：`SysNoticeController.java`、`ISysNoticeService.java`、`SysNoticeMapper.xml`、`ruoyi-framework/src/main/java/com/ruoyi/framework/aspectj/LogAspect.java`、`ruoyi-common/src/main/java/com/ruoyi/common/core/controller/BaseController.java`。

## 5. 接口、鉴权与数据映射

| 调用方 | 接口/事件 | 处理入口 | 实体/表 | 鉴权 | 证据路径 |
|---|---|---|---|---|---|
| `index.html` 公告面板 | `GET /system/notice/listTop`、`POST /system/notice/markRead` | `SysNoticeController#listTop/#markRead` | `sys_notice`、`sys_notice_read` | 仅登录（无 `@RequiresPermissions`），用户身份取自 `ShiroUtils.getSysUser()` | `SysNoticeController.java` |
| 通知公告列表页 | `POST /system/notice/list` | `SysNoticeController#list` + `startPage()` | `sys_notice` | `system:notice:list` | 同上、`sql/ry_20260319.sql:225` |
| 全站请求 | `/**` | Shiro `user,kickout,onlineSession,syncOnlineSession,csrfValidateFilter` | `sys_user`、会话表 | 未登录跳 `/login`；`/login`、`/register`、静态资源、`@Anonymous` 为 anon | `ShiroConfig.java:282-318` |
| 带 `@Log` 的写操作 | AOP 之后 | `LogAspect` | `sys_oper_log`（含 `oper_name`、`oper_ip`、`oper_param`、`json_result`、`cost_time`、`status`） | 由 `@RequiresPermissions` 前置控制 | `LogAspect.java`、`sql/ry_20260319.sql` `sys_oper_log` DDL |
| 参数配置 | `SysConfigServiceImpl#selectConfigByKey` | `sys_config` | 运行期可改键值 | `system:config:*` | `ruoyi-system/.../domain/SysConfig.java` |

- 数据权限/审计可用字段：`ShiroUtils.getUserId()/getLoginName()/getIp()/getSessionId()/isAdmin()`（`ruoyi-common/.../utils/ShiroUtils.java`）。
- `BaseEntity` 已带 `createBy/createTime/updateBy/updateTime/remark/params`（`params` 用于 `beginTime/endTime` 范围查询，是 RuoYi 时间筛选标准做法）。
- 出站 HTTP 现状：`ruoyi-common/.../utils/http/HttpUtils.java` 提供 `sendPost(url, param, contentType)`（`HttpURLConnection`，无读超时细分控制）；全仓无 `RestTemplate`/`java.net.http` 使用。
- 外部服务密钥现状：`application.yml`、`application-druid.yml` 均无第三方 AI 服务配置键；不存在 `DEEPSEEK` 相关代码或配置。

## 6. 公共资产与强制复用项

| 类型 | 名称 | 用途 | 使用入口 | 证据路径 |
|---|---|---|---|---|
| 响应模型 | `AjaxResult` / `TableDataInfo` | 统一 JSON 与分页返回 | 新控制器必须沿用 | `ruoyi-common/.../core/domain/AjaxResult.java` |
| 控制器基类 | `BaseController` | `startPage()`、`getDataTable()`、`success/error/toAjax`、`getLoginName()` | 所有新 `@Controller` 继承 | `ruoyi-common/.../core/controller/BaseController.java` |
| 实体基类 | `BaseEntity` | 审计字段与 `params` 时间范围 | 新 domain 继承 | `ruoyi-common/.../core/domain/BaseEntity.java` |
| 审计注解 | `@Log(title, businessType)` | 自动写 `sys_oper_log` | 所有写操作接口 | `ruoyi-common/.../annotation/Log.java`、`BusinessType.java` |
| 防重提交 | `@RepeatSubmit` | 拦截重复提交 | 发送消息接口候选 | `ruoyi-common/.../annotation/RepeatSubmit.java` |
| XSS 过滤 | `XssFilter` + `xss.urlPatterns` | 清洗 `getParameterValues`，**不覆盖 JSON 请求体** | 表单参数 POST 才受保护 | `XssHttpServletRequestWrapper.java:23-33`、`application.yml` `xss` |
| 前端表格 | `$.table.init` / `bootstrap-table` | 列表页统一实现 | 审计页、历史页 | `static/ruoyi/js/ry-ui.js` |
| 前端弹层 | `layer`（`top.layer.open` type 2 侧滑） | 面板类交互 | 客服对话面板 | `templates/index.html` 公告面板实现 |
| 参数配置 | `sys_config` + `selectConfigByKey` | 运行期可改的非敏感参数 | 系统提示词等候选 | `ruoyi-system/.../SysConfigServiceImpl.java` |
| 配置绑定 | `@Component + @ConfigurationProperties` | 映射 yml 配置块 | 新 `deepseek` 配置块 | `ruoyi-common/.../config/RuoYiConfig.java` |

## 7. 构建、启动、测试与运行验证

| 项目 | 命令/地址 | 实际结果 | 证据 |
|---|---|---|---|
| 安装 | `mvn -B compile`（依赖已在本地仓库缓存，无需额外安装步骤） | 未单独执行安装 | `evidence/baseline-compile.txt` |
| 构建 | `mvn -B -DskipTests compile` | 通过，exit 0，BUILD SUCCESS，2.210s，6 模块共 287 源文件 | `docs/ai/runs/task-001-deepseek-cs-chat/evidence/baseline-compile.txt` |
| 打包 | `mvn -B -DskipTests package`（产物 `ruoyi-admin/target/ruoyi-admin.jar`） | 本次未执行 | `ruoyi-admin/pom.xml`、`spring-boot-maven-plugin` |
| 启动 | IDE 运行 `RuoYiApplication` 或 `java -jar ruoyi-admin/target/ruoyi-admin.jar`；`ry.sh`/`ry.bat` 为 jar 启停脚本 | 本机 `127.0.0.1:3306` 无实例；G1 后改用外部 MySQL 实例（连接信息不落盘，经仓库外临时配置注入），`ry` 库已具备基线 | `00-run-plan.md` 数据库环境决定 |
| 单元测试 | 无（项目不存在 `src/test`，pom 无测试依赖） | **需先新增 test 依赖**；G1 已授权在 `ruoyi-system` 加 `spring-boot-starter-test`（test scope） | `find *Test.java` 空、`grep test pom.xml` 空 |
| 静态检查 | 无 Checkstyle/Sonar/PMD 配置；仅 `javac` 编译 | 不适用 | `.github/` 仅有 issue 模板，无 CI workflow |
| 页面/接口 | `http://localhost:{server.port}/login`（默认 80，本机 80 已被占用，联调需改用其他端口） | 待执行 R4：外部 `ry` 库可达（32 张基线表、`sys_user` 3 行、`cs_chat%` 0 张） | `00-run-plan.md` R3/R4 |
| 数据库初始化 | `sql/ry_20260319.sql`（表+基础数据）、`sql/quartz.sql` | 目标库已完成；本次增量脚本按 G1 授权在 `ry` 执行，仅限 `CREATE TABLE` 与 `sys_menu` 插入 | `sql/` 目录、`00-run-plan.md` |
| 库内既有账号与角色 | `select user_id, login_name from ry.sys_user; select role_id, role_name from ry.sys_role` | `admin(1)`→`超级管理员(1)`，`ry(2)`→`普通角色(2)`，`xubin(100)`→无角色；`sys_menu` 最大 `menu_id=1061`，`>=2200` 空闲；超管走代码放行 `*:*:*`（`UserRealm.java:66-69`） | 会话内只读查询输出 |

当前运行验证等级：**R2 已达标，R4/R5 具备执行条件**（外部库授权完成，待应用启动后取证）。

## 8. 项目约定、疑点与证据索引

- 命名和目录约定：
  - 表 `sys_*`/业务前缀，列 `snake_case`；domain 无 Lombok，纯 getter/setter + `ToStringBuilder`；字段校验注解写在 getter 上（见 `SysNotice#getNoticeTitle` 的 `@Xss/@NotBlank/@Size`）。
  - Mapper XML `resultMap` 用 `<result property/column>` 逐列对齐，公共查询抽成 `<sql id="xxxVo">`，`insert/update` 用 `<if>` 动态列，时间列用 `sysdate()`。
  - Controller 分层：`GET` 返回模板名、`POST /list` 返回 `TableDataInfo`、`POST /add|/edit|/remove` 返回 `AjaxResult`，权限串 `模块:实体:动作`。
  - 模板路径 `templates/<模块>/<实体>/{list页,add,edit,detail}.html`，页面首行 `<!DOCTYPE html>` + `th:replace="include :: header(...)"` 与 `footer` 片段。
  - 菜单与按钮权限通过 `sys_menu` 数据行定义（`M` 目录 / `C` 菜单 / `F` 按钮）。
- 测试约定：**不存在**。本次如要执行单元测试，必须先新增测试依赖与 `src/test` 目录（属构建配置变更，需人工确认）。
- 禁止或高冲突区域：
  - `sql/ry_20260319.sql` 为基线发布脚本，新功能 DDL/菜单应另建增量脚本，不改基线。
  - `templates/include.html` 的 `footer` 片段被全站页面引用，改动影响面大。
  - `ShiroConfig`、`LogAspect`、`DruidConfig` 属全局链路。
  - `templates/index.html` 是框架页（本次客服悬浮入口必须落在此文件），同一时刻只允许一个写入者。
  - `static/ruoyi/js/ry-ui.js`、`common.js` 为全站脚本。
- 关键疑点（2026-11-15 G1 已全部关闭，结论见 `docs/ai/runs/task-001-deepseek-cs-chat/00-run-plan.md` 变更记录）：
  - Q-01 出站调用形态 → 已定：非流式 + 面板 loading。
  - Q-03 运行验证条件 → 已定：使用外部 MySQL `ry` 库（共享实例，已授权执行本次增量脚本），可达成 R4/R5。
  - Q-04 测试依赖 → 已定：允许新增 `spring-boot-starter-test`（test scope）。
  - 遗留待人工核对：出站模型名与平台当前列表是否一致（配置项，非代码问题）。
- 本次任务可复用资产：`BaseController`/`AjaxResult`/`TableDataInfo`/`BaseEntity`/`@Log`/`@RepeatSubmit`/`ShiroUtils`/`sys_oper_log` 审计范式/`layer` 侧滑面板/`$.table.init` 列表页/`fastjson2`/JDK `java.net.http.HttpClient`（无需新增依赖）。
- 需要局部重扫的区域：`static/ruoyi/js/ry-ui.js` 的 `$.table` 参数全集（编码时按需精读）；`templates/system/notice/notice.html` 的 `$.table.init` 具体写法（编码时精读一次）。
