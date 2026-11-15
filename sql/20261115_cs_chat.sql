-- ----------------------------------------------------------------------------
-- 客服对话留痕与审计（task-001-deepseek-cs-chat）数据库脚本
-- ----------------------------------------------------------------------------
-- 用途：
--   1. 新建客服对话会话表 cs_chat_session（记录会话归属、标题、条数、最后消息时间）。
--   2. 新建客服对话消息留痕表 cs_chat_message（只追加，不允许更新与删除，用于审计追溯）。
--   3. 注册「客服对话审计」「我的对话记录」两个菜单及其按钮权限。
--
-- 执行前提：
--   1. 目标库已存在 RuoYi 4.8.3 基础表结构（含 sys_menu、sys_role、sys_user、sys_dept）。
--   2. 目标库为共享实例，本脚本正文不含 drop / truncate / delete 等破坏性语句，
--      回滚语句仅以注释形式提供在文件末尾，不会被执行。
--   3. 菜单 ID 占用 2200～2299 区间（基线库 max(menu_id)=1061，该区间空闲）；
--      执行前请先核对：select max(menu_id) from sys_menu; 若已有 2200+ 的行，需人工改号后再执行。
--   4. 需由人工在获得授权后执行，程序与智能体不自动执行本脚本。
--
-- 幂等性：
--   建表使用 create table if not exists；菜单插入使用 insert ignore（按 menu_id 主键去重）。
--   因此本脚本可重复执行，重复执行不会产生重复表或重复菜单。
--   注意：若 menu_id 已被其他功能占用，insert ignore 会静默跳过，此时需人工确认菜单归属。
-- ----------------------------------------------------------------------------

-- ----------------------------
-- 1、客服对话会话表
-- ----------------------------
create table if not exists cs_chat_session (
  session_id        bigint(20)      not null auto_increment    comment '会话ID',
  session_uuid      varchar(64)     not null                   comment '会话唯一标识',
  user_id           bigint(20)      not null                   comment '所属用户ID',
  user_name         varchar(50)     default ''                 comment '用户名称',
  dept_name         varchar(50)     default ''                 comment '部门名称',
  title             varchar(200)    default ''                 comment '会话标题（首条提问生成）',
  status            char(1)         default '0'                comment '会话状态（0进行中 1已结束）',
  msg_count         int(6)          default 0                  comment '消息条数',
  last_message_time datetime                                   comment '最后一条消息时间',
  del_flag          char(1)         default '0'                comment '删除标志（0存在 2删除）',
  create_by         varchar(64)     default ''                 comment '创建者',
  create_time       datetime                                   comment '创建时间',
  update_by         varchar(64)     default ''                 comment '更新者',
  update_time       datetime                                   comment '更新时间',
  remark            varchar(500)    default ''                 comment '备注',
  primary key (session_id),
  unique key uk_cs_session_uuid (session_uuid),
  key idx_cs_session_user (user_id, last_message_time),
  key idx_cs_session_del (del_flag)
) engine=innodb auto_increment=100 comment = '客服对话会话表';

-- ----------------------------
-- 2、客服对话消息留痕表（只追加，无 update_by/update_time/del_flag 列）
-- ----------------------------
create table if not exists cs_chat_message (
  message_id        bigint(20)      not null auto_increment    comment '消息ID',
  session_id        bigint(20)      not null                   comment '会话ID',
  session_uuid      varchar(64)     default ''                 comment '会话唯一标识',
  user_id           bigint(20)      not null                   comment '所属用户ID',
  user_name         varchar(50)     default ''                 comment '用户名称',
  role              varchar(16)     not null                   comment '消息角色（user提问 assistant回答）',
  content           text                                         comment '消息内容',
  status            char(1)         default '0'                comment '调用结果（0成功 1失败）',
  error_msg         varchar(500)    default ''                 comment '失败错误说明',
  model             varchar(64)     default ''                 comment '使用的模型',
  prompt_tokens     int(11)         default 0                  comment '输入令牌数',
  completion_tokens int(11)         default 0                  comment '输出令牌数',
  cost_time         bigint(20)      default 0                  comment '出站耗时（毫秒）',
  ip_addr           varchar(128)    default ''                 comment '操作来源IP',
  create_by         varchar(64)     default ''                 comment '创建者',
  create_time       datetime                                   comment '创建时间',
  primary key (message_id),
  key idx_cs_msg_session (session_id, message_id),
  key idx_cs_msg_user_time (user_id, create_time),
  key idx_cs_msg_uuid (session_uuid)
) engine=innodb auto_increment=100 comment = '客服对话消息留痕表';

-- ----------------------------
-- 3、菜单与按钮权限（占用 menu_id 2200～2299）
-- ----------------------------
-- 客服对话审计（挂在 系统监控 2 下）
insert ignore into sys_menu values('2200', '客服对话审计', '2', '10', '/monitor/csaudit', '', 'C', '0', '1', 'monitor:csaudit:view',   'fa fa-comments-o', 'admin', sysdate(), '', null, '客服对话审计菜单');
-- 客服对话审计按钮
insert ignore into sys_menu values('2201', '审计查询', '2200', '1',  '#', '', 'F', '0', '1', 'monitor:csaudit:list',   '#', 'admin', sysdate(), '', null, '');
insert ignore into sys_menu values('2202', '审计删除', '2200', '2',  '#', '', 'F', '0', '1', 'monitor:csaudit:remove', '#', 'admin', sysdate(), '', null, '');
insert ignore into sys_menu values('2203', '审计导出', '2200', '3',  '#', '', 'F', '0', '1', 'monitor:csaudit:export', '#', 'admin', sysdate(), '', null, '');
insert ignore into sys_menu values('2204', '审计明细', '2200', '4',  '#', '', 'F', '0', '1', 'monitor:csaudit:detail', '#', 'admin', sysdate(), '', null, '');
-- 我的对话记录（挂在 系统管理 1 下）
insert ignore into sys_menu values('2210', '我的对话记录', '1', '12', '/system/cschat/history', '', 'C', '0', '1', 'system:cschat:view', 'fa fa-history', 'admin', sysdate(), '', null, '我的对话记录菜单');

-- ----------------------------
-- 4、非超管角色授权示例（默认不启用）
-- ----------------------------
-- 说明：本库超管（role_id=1）在 sys_role_menu 中无记录，代码对超管直接放行 *:*:*，
--       因此无需为超管插入授权。普通角色需要人工按下述示例授权后再使用。
-- insert into sys_role_menu values ('2', '2200');
-- insert into sys_role_menu values ('2', '2201');
-- insert into sys_role_menu values ('2', '2202');
-- insert into sys_role_menu values ('2', '2203');
-- insert into sys_role_menu values ('2', '2204');
-- insert into sys_role_menu values ('2', '2210');

-- ----------------------------
-- 5、回滚段（整段注释，需要回滚时由人工去掉注释后执行）
-- ----------------------------
-- delete from sys_role_menu where menu_id between 2200 and 2299;
-- delete from sys_menu where menu_id between 2200 and 2299;
-- drop table if exists cs_chat_message;
-- drop table if exists cs_chat_session;
