package com.ruoyi.system.service;

import java.util.List;
import com.ruoyi.system.domain.CsChatMessage;
import com.ruoyi.system.domain.CsChatSession;

/**
 * 客服对话留痕查询 服务层
 * 
 * @author ruoyi
 */
public interface ICsChatQueryService
{
    /**
     * 查询本人会话列表（SQL 内硬编码 user_id 过滤）
     * 
     * @param session 会话信息
     * @return 会话集合
     */
    List<CsChatSession> selectMySessionList(CsChatSession session);

    /**
     * 查询审计会话列表（全部用户）
     * 
     * @param session 会话信息
     * @return 会话集合
     */
    List<CsChatSession> selectAuditSessionList(CsChatSession session);

    /**
     * 查询审计消息列表
     * 
     * @param message 消息信息
     * @return 消息集合
     */
    List<CsChatMessage> selectAuditMessageList(CsChatMessage message);

    /**
     * 按会话标识查询会话
     * 
     * @param sessionUuid 会话标识
     * @return 会话信息
     */
    CsChatSession selectSessionByUuid(String sessionUuid);

    /**
     * 批量逻辑删除会话
     * 
     * @param ids 需要删除的会话ID
     * @return 结果
     */
    int deleteSessionByIds(String ids);
}
