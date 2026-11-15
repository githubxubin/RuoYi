package com.ruoyi.system.mapper;

import java.util.List;
import com.ruoyi.system.domain.CsChatSession;

/**
 * 客服对话会话 数据层
 *
 * @author ruoyi
 */
public interface CsChatSessionMapper
{
    /**
     * 通过会话唯一标识查询会话
     *
     * @param sessionUuid 会话唯一标识
     * @return 会话信息
     */
    public CsChatSession selectSessionByUuid(String sessionUuid);

    /**
     * 查询会话列表（审计用，不限用户）
     *
     * @param session 会话信息
     * @return 会话集合
     */
    public List<CsChatSession> selectSessionList(CsChatSession session);

    /**
     * 查询当前用户的会话列表
     *
     * @param session 会话信息
     * @return 会话集合
     */
    public List<CsChatSession> selectMySessionList(CsChatSession session);

    /**
     * 新增会话
     *
     * @param session 会话信息
     * @return 结果
     */
    public int insertSession(CsChatSession session);

    /**
     * 会话产生新消息后更新会话摘要信息
     *
     * @param session 会话信息
     * @return 结果
     */
    public int updateSessionOnMessage(CsChatSession session);

    /**
     * 批量删除会话（逻辑删除）
     *
     * @param sessionIds 需要删除的会话ID
     * @return 结果
     */
    public int deleteSessionByIds(String[] sessionIds);
}
