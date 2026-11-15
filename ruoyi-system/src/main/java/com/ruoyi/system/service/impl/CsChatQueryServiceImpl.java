package com.ruoyi.system.service.impl;

import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import com.ruoyi.common.core.text.Convert;
import com.ruoyi.system.domain.CsChatMessage;
import com.ruoyi.system.domain.CsChatSession;
import com.ruoyi.system.mapper.CsChatMessageMapper;
import com.ruoyi.system.mapper.CsChatSessionMapper;
import com.ruoyi.system.service.ICsChatQueryService;

/**
 * 客服对话留痕查询 服务层实现
 * 
 * @author ruoyi
 */
@Service
public class CsChatQueryServiceImpl implements ICsChatQueryService
{
    @Autowired
    private CsChatSessionMapper sessionMapper;

    @Autowired
    private CsChatMessageMapper messageMapper;

    /**
     * 查询本人会话列表，用户过滤由 selectMySessionList 的 SQL 硬编码保证
     */
    @Override
    public List<CsChatSession> selectMySessionList(CsChatSession session)
    {
        return sessionMapper.selectMySessionList(session);
    }

    /**
     * 查询审计会话列表
     */
    @Override
    public List<CsChatSession> selectAuditSessionList(CsChatSession session)
    {
        return sessionMapper.selectSessionList(session);
    }

    /**
     * 查询审计消息列表
     */
    @Override
    public List<CsChatMessage> selectAuditMessageList(CsChatMessage message)
    {
        return messageMapper.selectMessageList(message);
    }

    /**
     * 按会话标识查询会话
     */
    @Override
    public CsChatSession selectSessionByUuid(String sessionUuid)
    {
        return sessionMapper.selectSessionByUuid(sessionUuid);
    }

    /**
     * 批量逻辑删除会话
     */
    @Override
    public int deleteSessionByIds(String ids)
    {
        return sessionMapper.deleteSessionByIds(Convert.toStrArray(ids));
    }
}
