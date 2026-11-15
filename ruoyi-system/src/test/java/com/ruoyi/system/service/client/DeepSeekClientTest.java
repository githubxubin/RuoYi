package com.ruoyi.system.service.client;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import com.ruoyi.system.config.DeepSeekProperties;

/**
 * DeepSeek 出站客户端单元测试（TC-07：成功、HTTP 错误、超时、解析失败四种分支）
 *
 * @author ruoyi
 */
public class DeepSeekClientTest
{
    /** 伪造密钥，仅用于验证请求头构造与脱敏，不对应任何真实凭据 */
    private static final String FAKE_API_KEY = "test-key-value";

    private static final String SUCCESS_BODY = "{\"model\":\"deepseek-chat-test\",\"choices\":[{\"message\":{\"role\":\"assistant\",\"content\":\"可以在个人中心修改密码\"}}],\"usage\":{\"prompt_tokens\":11,\"completion_tokens\":22}}";

    private static final String ERROR_BODY = "{\"error\":{\"message\":\"Authentication Fails\",\"type\":\"authentication_error\"}}";

    private DeepSeekProperties properties;

    private HttpClient httpClient;

    private DeepSeekClient client;

    private List<DeepSeekMessage> messages;

    @BeforeEach
    public void setUp()
    {
        properties = new DeepSeekProperties();
        properties.setApiKey(FAKE_API_KEY);
        client = new DeepSeekClient(properties);
        httpClient = mock(HttpClient.class);
        client.setHttpClient(httpClient);
        messages = Collections.singletonList(new DeepSeekMessage("user", "怎么修改密码"));
    }

    @Test
    public void chatShouldReturnContentWhenHttpSucceeds() throws Exception
    {
        mockResponse(200, SUCCESS_BODY);

        DeepSeekResult result = assertDoesNotThrow(() -> client.chat(messages));

        assertTrue(result.isSuccess());
        assertEquals("可以在个人中心修改密码", result.getContent());
        assertEquals(11, result.getPromptTokens());
        assertEquals(22, result.getCompletionTokens());
        assertEquals("deepseek-chat-test", result.getModel());
        assertTrue(result.getCostTime() >= 0);
    }

    @Test
    public void chatShouldReturnHttpErrorCodeWhenStatusNotSuccess() throws Exception
    {
        mockResponse(401, ERROR_BODY);

        DeepSeekResult result = assertDoesNotThrow(() -> client.chat(messages));

        assertFalse(result.isSuccess());
        assertEquals("HTTP_401", result.getErrorCode());
        assertTrue(result.getCostTime() >= 0);
        assertFalse(result.getErrorMessage().contains(FAKE_API_KEY));
    }

    @Test
    public void chatShouldReturnTimeoutWhenRequestTimeout() throws Exception
    {
        when(httpClient.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
                .thenThrow(new HttpTimeoutException("timeout"));

        DeepSeekResult result = assertDoesNotThrow(() -> client.chat(messages));

        assertFalse(result.isSuccess());
        assertEquals("TIMEOUT", result.getErrorCode());
        assertEquals("请求超时", result.getErrorMessage());
    }

    @Test
    public void chatShouldReturnParseErrorWhenChoicesMissing() throws Exception
    {
        mockResponse(200, "{}");

        DeepSeekResult result = assertDoesNotThrow(() -> client.chat(messages));

        assertFalse(result.isSuccess());
        assertEquals("PARSE", result.getErrorCode());
    }

    @Test
    public void chatShouldPostBearerRequestToConfiguredUrl() throws Exception
    {
        mockResponse(200, SUCCESS_BODY);

        DeepSeekResult result = assertDoesNotThrow(() -> client.chat(messages));
        assertTrue(result.isSuccess());

        ArgumentCaptor<HttpRequest> captor = ArgumentCaptor.forClass(HttpRequest.class);
        verify(httpClient).send(captor.capture(), any(HttpResponse.BodyHandler.class));
        HttpRequest request = captor.getValue();
        Optional<String> authorization = request.headers().firstValue("Authorization");
        assertTrue(authorization.isPresent());
        assertTrue(authorization.get().startsWith("Bearer "));
        assertEquals(properties.getBaseUrl() + "/chat/completions", request.uri().toString());
    }

    @Test
    public void chatShouldFallBackToConfiguredModelAndZeroTokensWhenBodyIncomplete() throws Exception
    {
        mockResponse(200, "{\"choices\":[{\"message\":{\"content\":\"答案\"}}]}");

        DeepSeekResult result = assertDoesNotThrow(() -> client.chat(messages));

        assertTrue(result.isSuccess());
        assertEquals(properties.getModel(), result.getModel());
        assertEquals(0, result.getPromptTokens());
        assertEquals(0, result.getCompletionTokens());
    }

    @SuppressWarnings("unchecked")
    private void mockResponse(int status, String body) throws Exception
    {
        HttpResponse<String> response = mock(HttpResponse.class);
        when(response.statusCode()).thenReturn(status);
        when(response.body()).thenReturn(body);
        doReturn(response).when(httpClient).send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class));
    }
}
