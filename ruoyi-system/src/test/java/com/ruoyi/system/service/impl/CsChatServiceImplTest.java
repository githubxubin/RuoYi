package com.ruoyi.system.service.impl;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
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
 * 客服对话服务层单元测试（TC-03/05/06/09/11）
 * 
 * @author ruoyi
 */
@ExtendWith(MockitoExtension.class)
public class CsChatServiceImplTest
{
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
        properties.setEnabled(true);
        properties.setApiKey("fake-key-for-unit-test-only");
        properties.setModel("test-model");
        properties.setMaxHistory(10);
        properties.setMaxInputLength(2000);
        properties.setSystemPrompt("你是在线客服助手。");
        service = new CsChatServiceImpl();
        ReflectionTestUtils.setField(service, "sessionMapper", sessionMapper);
        ReflectionTestUtils.setField(service, "messageMapper", messageMapper);
        ReflectionTestUtils.setField(service, "deepSeekClient", deepSeekClient);
        ReflectionTestUtils.setField(service, "properties", properties);
    }

    /** TC-03：功能未启用，受理前拦截，不建会话、不落库、不出站 */
    @Test
    public void testSendDisabled()
    {
        properties.setEnabled(false);
        CsChatSendResult result = service.send(null, "你好", 1L, "tester", "", "10.0.0.1");
        assertFalse(result.isSuccess());
        assertEquals("DISABLED", result.getErrorCode());
        assertEquals("客服功能未启用", result.getErrorMessage());
        assertNoSideEffect();
    }

    /** TC-03：未配置密钥 */
    @Test
    public void testSendNoKey()
    {
        properties.setApiKey("");
        CsChatSendResult result = service.send(null, "你好", 1L, "tester", "", "10.0.0.1");
        assertFalse(result.isSuccess());
        assertEquals("NO_KEY", result.getErrorCode());
        assertEquals("客服服务未配置，请联系管理员", result.getErrorMessage());
        assertNoSideEffect();
    }

    /** TC-03：空白输入（trim 后为空） */
    @Test
    public void testSendEmptyInput()
    {
        CsChatSendResult result = service.send("uuid-1", "   ", 1L, "tester", "", "10.0.0.1");
        assertFalse(result.isSuccess());
        assertEquals("EMPTY_INPUT", result.getErrorCode());
        assertEquals("请输入咨询内容", result.getErrorMessage());
        assertNoSideEffect();
    }

    /** TC-03：超长输入 */
    @Test
    public void testSendTooLong()
    {
        String content = new String(new char[properties.getMaxInputLength() + 1]).replace('\0', 'a');
        CsChatSendResult result = service.send("uuid-1", content, 1L, "tester", "", "10.0.0.1");
        assertFalse(result.isSuccess());
        assertEquals("TOO_LONG", result.getErrorCode());
        assertEquals("咨询内容过长，单次最多 " + properties.getMaxInputLength() + " 字", result.getErrorMessage());
        assertNoSideEffect();
    }

    /** TC-05：出站上下文 = system + 最近 maxHistory 条（原顺序） + 本次提问 */
    @Test
    public void testSendBuildContextUsesRecentHistoryWindow()
    {
        CsChatSession exist = existSession(7L, 1L);
        when(sessionMapper.selectSessionByUuid("uuid-2")).thenReturn(exist);
        List<CsChatMessage> recent = new ArrayList<>();
        for (int i = 0; i < 10; i++)
        {
            CsChatMessage m = new CsChatMessage();
            m.setRole(i % 2 == 0 ? "user" : "assistant");
            m.setContent("history-" + i);
            m.setStatus("0");
            recent.add(m);
        }
        when(messageMapper.selectRecentMessages(7L, 10)).thenReturn(recent);
        DeepSeekResult ok = okResult("好的");
        when(deepSeekClient.chat(anyList())).thenReturn(ok);

        CsChatSendResult result = service.send("uuid-2", "本次提问", 1L, "tester", "", "10.0.0.1");
        assertTrue(result.isSuccess());

        ArgumentCaptor<List<DeepSeekMessage>> captor = ArgumentCaptor.forClass(List.class);
        verify(deepSeekClient).chat(captor.capture());
        List<DeepSeekMessage> sent = captor.getValue();
        assertEquals(12, sent.size());
        assertEquals("system", sent.get(0).getRole());
        assertEquals("你是在线客服助手。", sent.get(0).getContent());
        for (int i = 0; i < 10; i++)
        {
            assertEquals(recent.get(i).getRole(), sent.get(i + 1).getRole());
            assertEquals(recent.get(i).getContent(), sent.get(i + 1).getContent());
        }
        assertEquals("user", sent.get(11).getRole());
        assertEquals("本次提问", sent.get(11).getContent());
    }

    /** TC-06：会话归属他人，直接拒绝且不出站 */
    @Test
    public void testSendOtherUsersSessionRejected()
    {
        when(sessionMapper.selectSessionByUuid("uuid-3")).thenReturn(existSession(8L, 1L));
        ServiceException ex = assertThrows(ServiceException.class,
            () -> service.send("uuid-3", "你好", 2L, "other", "", "10.0.0.1"));
        assertTrue(ex.getMessage().contains("无权访问该会话"));
        verify(deepSeekClient, never()).chat(anyList());
        verify(messageMapper, never()).insertMessage(any());
    }

    /** TC-09：成功路径落库顺序 建会话→查历史→落用户行→出站→落回复行→更新会话 */
    @Test
    public void testSendSuccessPersistenceOrder()
    {
        doAnswerFillSessionId();
        when(messageMapper.selectRecentMessages(anyLong(), anyInt())).thenReturn(Collections.emptyList());
        DeepSeekResult ok = okResult("答复内容");
        when(deepSeekClient.chat(anyList())).thenReturn(ok);

        CsChatSendResult result = service.send(null, "你好呀", 1L, "tester", "", "10.0.0.1");
        assertTrue(result.isSuccess());
        assertEquals("答复内容", result.getReplyContent());

        InOrder inOrder = inOrder(sessionMapper, messageMapper, deepSeekClient);
        inOrder.verify(sessionMapper).insertSession(any());
        inOrder.verify(messageMapper).selectRecentMessages(anyLong(), anyInt());
        ArgumentCaptor<CsChatMessage> userRow = ArgumentCaptor.forClass(CsChatMessage.class);
        inOrder.verify(messageMapper).insertMessage(userRow.capture());
        inOrder.verify(deepSeekClient).chat(anyList());
        ArgumentCaptor<CsChatMessage> assistantRow = ArgumentCaptor.forClass(CsChatMessage.class);
        inOrder.verify(messageMapper).insertMessage(assistantRow.capture());
        inOrder.verify(sessionMapper).updateSessionOnMessage(any());

        assertEquals("user", userRow.getValue().getRole());
        assertEquals("0", userRow.getValue().getStatus());
        assertEquals("你好呀", userRow.getValue().getContent());
        assertEquals("assistant", assistantRow.getValue().getRole());
        assertEquals("0", assistantRow.getValue().getStatus());
        assertEquals("答复内容", assistantRow.getValue().getContent());

        ArgumentCaptor<CsChatSession> updated = ArgumentCaptor.forClass(CsChatSession.class);
        verify(sessionMapper).updateSessionOnMessage(updated.capture());
        assertEquals(2, updated.getValue().getMsgCount().intValue());
        assertNotNull(updated.getValue().getLastMessageTime());
        assertEquals("你好呀", updated.getValue().getTitle());
    }

    /** TC-11：出站失败，回复行仍以 status=1 落库，返回中文可读提示 */
    @Test
    public void testSendUpstreamFailureStillLogged()
    {
        doAnswerFillSessionId();
        when(messageMapper.selectRecentMessages(anyLong(), anyInt())).thenReturn(Collections.emptyList());
        when(deepSeekClient.chat(anyList())).thenReturn(DeepSeekResult.fail("TIMEOUT", "请求超时", 123L));

        CsChatSendResult result = service.send(null, "你好呀", 1L, "tester", "", "10.0.0.1");
        assertFalse(result.isSuccess());
        assertEquals("TIMEOUT", result.getErrorCode());
        assertEquals("客服响应超时，请稍后重试", result.getErrorMessage());

        ArgumentCaptor<CsChatMessage> messages = ArgumentCaptor.forClass(CsChatMessage.class);
        verify(messageMapper, times(2)).insertMessage(messages.capture());
        CsChatMessage assistant = messages.getAllValues().get(1);
        assertEquals("assistant", assistant.getRole());
        assertEquals("1", assistant.getStatus());
        assertEquals("请求超时", assistant.getErrorMsg());
        assertEquals("", assistant.getContent());
        assertEquals(123L, (long) assistant.getCostTime());
        assertEquals("test-model", assistant.getModel());
    }

    private CsChatSession existSession(Long sessionId, Long userId)
    {
        CsChatSession session = new CsChatSession();
        session.setSessionId(sessionId);
        session.setSessionUuid("uuid-x");
        session.setUserId(userId);
        session.setUserName("owner");
        session.setTitle("已有会话");
        session.setStatus("0");
        session.setMsgCount(4);
        return session;
    }

    /** 模拟 insertSession 回填自增主键 */
    private void doAnswerFillSessionId()
    {
        org.mockito.Mockito.doAnswer(invocation -> {
            CsChatSession session = invocation.getArgument(0);
            session.setSessionId(9L);
            return 1;
        }).when(sessionMapper).insertSession(any());
    }

    /** 成功出站结果：用 mock 避免依赖 DeepSeekResult.ok 的入参细节 */
    private DeepSeekResult okResult(String content)
    {
        DeepSeekResult result = org.mockito.Mockito.mock(DeepSeekResult.class);
        when(result.isSuccess()).thenReturn(true);
        when(result.getContent()).thenReturn(content);
        when(result.getModel()).thenReturn("test-model");
        when(result.getPromptTokens()).thenReturn(11);
        when(result.getCompletionTokens()).thenReturn(7);
        when(result.getCostTime()).thenReturn(45L);
        return result;
    }

    private void assertNoSideEffect()
    {
        verify(sessionMapper, never()).insertSession(any());
        verify(messageMapper, never()).insertMessage(any());
        verify(deepSeekClient, never()).chat(anyList());
    }
}
