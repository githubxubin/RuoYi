package com.ruoyi.system.service;

import java.util.List;
import com.ruoyi.system.domain.CsChatMessage;
import com.ruoyi.system.domain.CsChatSendResult;

/**
 * 客服对话 服务层
 * 
 * @author ruoyi
 */
public interface ICsChatService
{
    /**
     * 受理一次提问：校验 → 建/复用会话 → 落用户行 → 出站 → 落回复行 → 更新会话计数
     * 
     * @param sessionUuid 会话标识，空则新建
     * @param content 咨询内容
     * @param userId 当前用户ID，必须由调用方从 Shiro 取值传入
     * @param userName 当前登录名
     * @param deptName 当前用户部门名称
     * @param ipAddr 当前请求地址
     * @return 受理结果
     */
    CsChatSendResult send(String sessionUuid, String content, Long userId, String userName, String deptName,
        String ipAddr);

    /**
     * 查询本人会话的消息明细
     * 
     * @param sessionUuid 会话标识
     * @param userId 当前用户ID
     * @return 消息集合
     */
    List<CsChatMessage> listMessages(String sessionUuid, Long userId);
}
