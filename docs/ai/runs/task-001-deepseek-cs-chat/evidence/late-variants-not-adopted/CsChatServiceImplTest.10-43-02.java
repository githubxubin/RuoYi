package com.ruoyi.system.service.impl;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import com.ruoyi.common.exception.ServiceException;
import com.ruoyi.system.config.DeepSeekProperties;
import com.ruoyi.system.domain.CsChatMessage;
import com.ruoyi.system.domain.CsChatSendResult;
import com.ruoyi.system.domain.CsChatSession;
import com.ruoyi.system.mapper.CsChatMessageMapper;
import com.ruoyi.system.mapper.CsChatSessionMapper;
import com.ruoyi.system.service.client.DeepSeekClient;
import com.ruoyi.system.service.client.DeepSeekMessage;
import com.ruoyi.system.service.client.DeepSeekResult;

/**
 * 客服对话服务层单元测试（覆盖任务单第 7 节 5 类场景：TC-03 受理前校验、TC-05 上下文窗口、
 * TC-06 会话归属、TC-09 落库顺序、TC-11 出站失败留痕）
 * <p>
 * 仅使用内存 mock，不连接数据库、不出站真实请求；密钥字段为占位假值，仅存在于测试代码。
 *
 * @author ruoyi
 */
@ExtendWith(MockitoExtension.class)
public class CsChatServiceImplTest
{
    private static final String SYSTEM_PROMPT = "你是在线客服助手。";

    @Mock
    private CsChatSessionMapper sessionMapper;

    @Mock
    private CsChatMessageMapper messageMapper;

    @Mock
    private DeepSeekClient deepSeekClient;

    private DeepSeekProperties properties;

    private CsChatServiceImpl service;

    @BeforeEach
    public void setUp()
    {
        properties = new DeepSeekProperties();
        properties.setSystemPrompt(SYSTEM_PROMPT);
        properties.setModel("test-model");
        properties.setEnabled(true);
        properties.setApiKey("fake-key-for-unit-test-only");
        properties.setMaxHistory(10);
        properties.setMaxInputLength(2000);
        service = new CsChatServiceImpl();
        ReflectionTestUtils.setField(service, "sessionMapper", sessionMapper);
        ReflectionTestUtils.setField(service, "messageMapper", messageMapper);
        ReflectionTestUtils.setField(service, "properties", properties);
        ReflectionTestUtils.setField(service, "deepSeekClient", deepSeekClient);
    }

    /**
     * TC-03 受理前校验：四种拦截码与中文文案，且不建会话、不落消息、不出站
     */
    @Test
    public void testSendPreCheck()
    {
        properties.setEnabled(false);
        assertPreCheckFail("DISABLED", "客服功能未启用", service.send("uuid-1", "你好", 1L, "tester", "", "10.0.0.1"));

        properties.setEnabled(true);
        properties.setApiKey("");
        assertPreCheckFail("NO_KEY", "客服服务未配置，请联系管理员",
            service.send("uuid-1", "你好", 1L, "tester", "", "10.0.0.1"));

        properties.setApiKey("fake-key-for-unit-test-only");
        assertPreCheckFail("EMPTY_INPUT", "请输入咨询内容",
            service.send("uuid-1", "   ", 1L, "tester", "", "10.0.0.1"));

        String oversize = repeat('a', properties.getMaxInputLength() + 1);
        assertPreCheckFail("TOO_LONG", "咨询内容过长，单次最多 2000 字",
            service.send("uuid-1", oversize, 1L, "tester", "", "10.0.0.1"));

        assertNoSideEffect();
    }

    /**
     * TC-05 上下文窗口：system + 最近 maxHistory 条成功历史（保持原顺序） + 本次提问；失败历史行不进入上下文
     */
    @Test
    public void testSendBuildContextWindow()
    {
        CsChatSession exist = existSession(7L, 1L);
        when(sessionMapper.selectSessionByUuid("uuid-2")).thenReturn(exist);
        List<CsChatMessage> recent = new ArrayList<>();
        for (int i = 0; i < 11; i++)
        {
            CsChatMessage message = new CsChatMessage();
            message.setRole(i % 2 == 0 ? "user" : "assistant");
            message.setContent("history-" + i);
            message.setStatus(i == 0 ? "1" : "0");
            recent.add(message);
        }
        when(messageMapper.selectRecentMessages(7L, 10)).thenReturn(recent);
        when(deepSeekClient.chat(anyList())).thenReturn(DeepSeekResult.ok("好的", "test-model", 11, 7, 45L));

        CsChatSendResult result = service.send("uuid-2", "本次提问", 1L, "tester", "", "10.0.0.1");

        assertTrue(result.isSuccess());
        assertEquals("uuid-exist", result.getSessionUuid());
        assertEquals("好的", result.getReplyContent());
        assertEquals(45L, result.getCostTime());
        ArgumentCaptor<List> captor = ArgumentCaptor.forClass(List.class);
        verify(deepSeekClient).chat(captor.capture());
        List<?> sent = captor.getValue();
        assertEquals(12, sent.size());
        assertEquals("system", ((DeepSeekMessage) sent.get(0)).getRole());
        assertEquals(SYSTEM_PROMPT, ((DeepSeekMessage) sent.get(0)).getContent());
        int cursor = 1;
        for (int i = 0; i < recent.size(); i++)
        {
            if ("1".equals(recent.get(i).getStatus()))
            {
                continue;
            }
            DeepSeekMessage item = (DeepSeekMessage) sent.get(cursor++);
            assertEquals(recent.get(i).getRole(), item.getRole());
            assertEquals(recent.get(i).getContent(), item.getContent());
        }
        DeepSeekMessage last = (DeepSeekMessage) sent.get(11);
        assertEquals("user", last.getRole());
        assertEquals("本次提问", last.getContent());
        verify(sessionMapper, never()).insertSession(any());
    }

    /**
     * TC-06 会话归属：他人会话直接拒绝且不出站、不落库；不存在标识为当前用户新建；会话不存在与明细越权同样拒绝
     */
    @Test
    public void testSendSessionOwnership()
    {
        when(sessionMapper.selectSessionByUuid("uuid-3")).thenReturn(existSession(8L, 1L));
        ServiceException ex = assertThrows(ServiceException.class,
            () -> service.send("uuid-3", "你好", 2L, "other", "", "10.0.0.1"));
        assertTrue(ex.getMessage().contains("无权访问该会话"));
        verify(deepSeekClient, never()).chat(anyList());
        verify(messageMapper, never()).insertMessage(any());

        CsChatSession filled = doAnswerPersist();
        when(messageMapper.selectRecentMessages(anyLong(), anyInt())).thenReturn(Collections.<CsChatMessage> emptyList());
        when(deepSeekClient.chat(anyList())).thenReturn(DeepSeekResult.ok("答复", "test-model", 11, 7, 45L));
        service.send(null, "你好呀", 1L, "tester", "研发部", "10.0.0.1");
        assertEquals(1L, filled.getUserId().longValue());
        assertEquals("研发部", filled.getDeptName());
        assertNotNull(filled.getSessionUuid());

        when(sessionMapper.selectSessionByUuid("uuid-404")).thenReturn(null);
        filled = doAnswerPersist();
        service.send("uuid-404", "你好呀", 3L, "newbie", "", "10.0.0.1");
        assertEquals("uuid-404", filled.getSessionUuid());
        assertEquals(3L, filled.getUserId().longValue());

        when(sessionMapper.selectSessionByUuid("uuid-none")).thenReturn(null);
        ServiceException notFound = assertThrows(ServiceException.class,
            () -> service.listMessages("uuid-none", 1L));
        assertTrue(notFound.getMessage().contains("会话不存在"));

        when(sessionMapper.selectSessionByUuid("uuid-3")).thenReturn(existSession(8L, 1L));
        ServiceException forbid = assertThrows(ServiceException.class,
            () -> service.listMessages("uuid-3", 2L));
        assertTrue(forbid.getMessage().contains("无权访问该会话"));
        verify(messageMapper, never()).selectMessageList(any());
    }

    /**
     * TC-09 落库顺序（第 5.3 节）：建会话 → 查历史 → 落用户行 → 出站 → 落回复行 → 更新会话；标题取首条提问前 50 字
     */
    @Test
    public void testSendPersistenceOrder()
    {
        doAnswerPersist();
        when(messageMapper.selectRecentMessages(anyLong(), anyInt())).thenReturn(Collections.<CsChatMessage> emptyList());
        when(deepSeekClient.chat(anyList())).thenReturn(DeepSeekResult.ok("答复内容", "test-model", 11, 7, 45L));

        CsChatSendResult result = service.send(null, repeat('a', 60), 1L, "tester", "", "10.0.0.1");

        assertTrue(result.isSuccess());
        assertNotNull(result.getMessageId());
        InOrder inOrder = inOrder(sessionMapper, messageMapper, deepSeekClient);
        inOrder.verify(sessionMapper).insertSession(any());
        inOrder.verify(messageMapper).selectRecentMessages(anyLong(), anyInt());
        ArgumentCaptor<CsChatMessage> inserted = ArgumentCaptor.forClass(CsChatMessage.class);
        inOrder.verify(messageMapper).insertMessage(inserted.capture());
        inOrder.verify(deepSeekClient).chat(anyList());
        inOrder.verify(messageMapper).insertMessage(inserted.capture());
        inOrder.verify(sessionMapper).updateSessionOnMessage(any());

        CsChatMessage userRow = inserted.getAllValues().get(0);
        assertEquals("user", userRow.getRole());
        assertEquals("0", userRow.getStatus());
        assertEquals(9L, userRow.getSessionId().longValue());
        assertEquals(1L, userRow.getUserId().longValue());
        assertEquals("tester", userRow.getUserName());
        assertEquals("10.0.0.1", userRow.getIpAddr());
        assertEquals(60, userRow.getContent().length());
        CsChatMessage assistantRow = inserted.getAllValues().get(1);
        assertEquals("assistant", assistantRow.getRole());
        assertEquals("0", assistantRow.getStatus());
        assertEquals("答复内容", assistantRow.getContent());
        assertEquals("test-model", assistantRow.getModel());
        assertEquals(11, assistantRow.getPromptTokens().intValue());
        assertEquals(7, assistantRow.getCompletionTokens().intValue());
        assertEquals(45L, assistantRow.getCostTime().longValue());
        assertNull(assistantRow.getErrorMsg());

        ArgumentCaptor<CsChatSession> updated = ArgumentCaptor.forClass(CsChatSession.class);
        verify(sessionMapper).updateSessionOnMessage(updated.capture());
        assertEquals(9L, updated.getValue().getSessionId().longValue());
        assertEquals(2, updated.getValue().getMsgCount().intValue());
        assertNotNull(updated.getValue().getLastMessageTime());
        assertEquals(repeat('a', 50) + "…", updated.getValue().getTitle());
        assertEquals("tester", updated.getValue().getUpdateBy());
    }

    /**
     * TC-11 出站失败留痕：用户行与 status=1 回复行都落库，回复内容为空、原始原因入库、返回中文可读提示
     */
    @Test
    public void testSendUpstreamFailureLogged()
    {
        doAnswerPersist();
        when(messageMapper.selectRecentMessages(anyLong(), anyInt())).thenReturn(Collections.<CsChatMessage> emptyList());
        when(deepSeekClient.chat(anyList())).thenReturn(DeepSeekResult.fail("TIMEOUT", "read timed out", 123L));

        CsChatSendResult result = service.send(null, "你好呀", 1L, "tester", "", "10.0.0.1");

        assertFalse(result.isSuccess());
        assertEquals("TIMEOUT", result.getErrorCode());
        assertEquals("客服响应超时，请稍后重试", result.getErrorMessage());
        assertNull(result.getReplyContent());

        ArgumentCaptor<CsChatMessage> inserted = ArgumentCaptor.forClass(CsChatMessage.class);
        verify(messageMapper, times(2)).insertMessage(inserted.capture());
        assertEquals("你好呀", inserted.getAllValues().get(0).getContent());
        assertEquals("0", inserted.getAllValues().get(0).getStatus());
        CsChatMessage assistantRow = inserted.getAllValues().get(1);
        assertEquals("assistant", assistantRow.getRole());
        assertEquals("1", assistantRow.getStatus());
        assertEquals("", assistantRow.getContent());
        assertEquals("read timed out", assistantRow.getErrorMsg());
        assertEquals("test-model", assistantRow.getModel());
        assertEquals(123L, assistantRow.getCostTime().longValue());
        verify(sessionMapper).updateSessionOnMessage(any());

        when(deepSeekClient.chat(anyList())).thenReturn(DeepSeekResult.fail("HTTP_429", "too many requests", 12L));
        CsChatSendResult limited = service.send("uuid-x", "再问一次", 1L, "tester", "", "10.0.0.1");
        assertFalse(limited.isSuccess());
        assertEquals("HTTP_429", limited.getErrorCode());
        assertEquals("客服请求过于频繁，请稍后再试", limited.getErrorMessage());

        when(deepSeekClient.chat(anyList())).thenReturn(DeepSeekResult.fail("HTTP_401", "unauthorized", 12L));
        assertEquals("客服认证失败，请检查密钥配置",
            service.send("uuid-x", "再问一次", 1L, "tester", "", "10.0.0.1").getErrorMessage());

        when(deepSeekClient.chat(anyList())).thenReturn(DeepSeekResult.fail("PARSE", "bad json", 12L));
        assertEquals("客服响应解析失败",
            service.send("uuid-x", "再问一次", 1L, "tester", "", "10.0.0.1").getErrorMessage());
    }

    /**
     * 已存在会话的公共构造
     */
    private CsChatSession existSession(Long sessionId, Long userId)
    {
        CsChatSession session = new CsChatSession();
        session.setSessionId(sessionId);
        session.setSessionUuid("uuid-exist");
        session.setUserId(userId);
        session.setUserName("owner");
        session.setTitle("已有会话");
        session.setStatus("0");
        session.setMsgCount(4);
        return session;
    }

    /**
     * 模拟 insertSession 回填自增主键、insertMessage 回填消息主键，返回入库的会话对象
     */
    private CsChatSession doAnswerPersist()
    {
        final AtomicInteger messageId = new AtomicInteger(100);
        final CsChatSession created = new CsChatSession();
        doAnswer(invocation -> {
            CsChatSession session = invocation.getArgument(0);
            session.setSessionId(9L);
            created.setSessionId(9L);
            created.setSessionUuid(session.getSessionUuid());
            created.setUserId(session.getUserId());
            created.setDeptName(session.getDeptName());
            return 1;
        }).when(sessionMapper).insertSession(any());
        doAnswer(invocation -> {
            CsChatMessage message = invocation.getArgument(0);
            message.setMessageId((long) messageId.getAndIncrement());
            return 1;
        }).when(messageMapper).insertMessage(any());
        return created;
    }

    private void assertPreCheckFail(String errorCode, String errorMessage, CsChatSendResult result)
    {
        assertFalse(result.isSuccess());
        assertEquals(errorCode, result.getErrorCode());
        assertEquals(errorMessage, result.getErrorMessage());
        assertNull(result.getReplyContent());
    }

    private void assertNoSideEffect()
    {
        verify(sessionMapper, never()).insertSession(any());
        verify(messageMapper, never()).insertMessage(any());
        verify(deepSeekClient, never()).chat(anyList());
    }

    private static String repeat(char c, int count)
    {
        StringBuilder builder = new StringBuilder(count);
        for (int i = 0; i < count; i++)
        {
            builder.append(c);
        }
        return builder.toString();
    }
}
