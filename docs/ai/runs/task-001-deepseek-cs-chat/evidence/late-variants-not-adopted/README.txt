# 交付报告之后到达的两个变体（按人工决定：不采纳）
# 来源：worktree-agent-general-purpose-724df705，mtime 10:43:02 / 10:46:57（乙报告约 10:35；用户另建的 agent-yi 在同一工作树继续工作后因达 150 轮上限失败；与主控最终态逐文件 cmp 比对，它相对最终态的实际差异只有下面这两个文件（其余前端三件套与最终态一致））
# 采纳版本见 xubin/task-001-backend 与 xubin/task-001-front 分支（主控已验证 14/14 + TC-15 静态通过的那版）
# 变体 CsChatServiceImplTest：5 个方法（testSendPreCheck 把 4 个受理前校验合并为一个 case、testSendBuildContextWindow、
#   testSendSessionOwnership、testSendPersistenceOrder、testSendUpstreamFailureLogged），最终态为 8 个方法，断言粒度更高。
#   该变体从未随任何一次实跑验证（14/14 那次跑的是最终态），故不采纳。
# 变体 cs-chat.js：与最终态只有两处差异，都是对气泡 id 额外 escapeHtml 及相应的元素查找写法；行为等价，属纵深防御。
#   主控核对其内容仍只转义一次（无“双重转义”），失败与异常分支仍恢复发送按钮（无“弹窗按钮缺陷”），
#   即 agent-yi 判定的两个缺陷针对的是它自己接手前的旧版本，不适用于最终态。
# CsChatServiceImpl.10-22-28.java：乙把 del_flag 过滤下推到 SQL 的变体。不采纳原因：
#   过滤后已删除会话查不到 → 走「按同 uuid 新建」分支撞 uk_cs_session_uuid 唯一键，且历史留痕会被续写。
#   采纳版本改在服务层判断 DEL_FLAG_DELETED 后换新 uuid，旧会话留痕保持不可变。
# 7bf8939b 工作树内与 MAIN 不同的两个文件（ruoyi-system/pom.xml 10:11、CsChatSession.java 10:07）
#   只是我后续修复（surefire 3.5.4 钉版、@Excel 导出列）之前的旧版本，无独有内容，不单独归档。
