package com.ruoyi.system.mapper;

import java.util.List;
import org.apache.ibatis.annotations.Param;
import com.ruoyi.system.domain.CsChatMessage;

/**
 * 客服对话消息留痕 数据层（只追加，不提供修改与删除）
 *
 * @author ruoyi
 */
public interface CsChatMessageMapper
{
    /**
     * 新增消息留痕
     *
     * @param message 消息信息
     * @return 结果
     */
    public int insertMessage(CsChatMessage message);

    /**
     * 查询消息列表
     *
     * @param message 消息信息
     * @return 消息集合
     */
    public List<CsChatMessage> selectMessageList(CsChatMessage message);

    /**
     * 查询会话最近的若干条消息（按消息ID升序返回）
     *
     * @param sessionId 会话ID
     * @param limit 条数
     * @return 消息集合
     */
    public List<CsChatMessage> selectRecentMessages(@Param("sessionId") Long sessionId, @Param("limit") int limit);
}
