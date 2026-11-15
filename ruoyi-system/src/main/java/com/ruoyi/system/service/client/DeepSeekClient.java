package com.ruoyi.system.service.client;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.TimeoutException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import com.alibaba.fastjson2.JSON;
import com.alibaba.fastjson2.JSONArray;
import com.alibaba.fastjson2.JSONObject;
import com.ruoyi.system.config.DeepSeekProperties;

/**
 * DeepSeek 出站客户端：只负责出站调用与结果归一化，不做业务校验，不向调用方抛出异常
 *
 * @author ruoyi
 */
@Component
public class DeepSeekClient
{
    private static final Logger log = LoggerFactory.getLogger(DeepSeekClient.class);

    /** 响应体摘要最大长度 */
    private static final int MAX_SUMMARY_LENGTH = 500;

    private final DeepSeekProperties properties;

    private HttpClient httpClient;

    public DeepSeekClient(DeepSeekProperties properties)
    {
        this.properties = properties;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofMillis(properties.getTimeoutMs())).build();
    }

    /**
     * 测试接缝：允许注入伪客户端
     */
    public void setHttpClient(HttpClient httpClient)
    {
        this.httpClient = httpClient;
    }

    /**
     * 发起对话补全请求
     *
     * @param messages 对话消息列表
     * @return 调用结果，失败时通过 errorCode/errorMessage 返回，不抛异常
     */
    public DeepSeekResult chat(List<DeepSeekMessage> messages)
    {
        long start = System.currentTimeMillis();
        try
        {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(properties.getBaseUrl() + "/chat/completions"))
                    .timeout(Duration.ofMillis(properties.getTimeoutMs()))
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .header("Authorization", "Bearer " + properties.getApiKey())
                    .POST(HttpRequest.BodyPublishers.ofString(buildRequestBody(messages), StandardCharsets.UTF_8))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            return toResult(response, System.currentTimeMillis() - start);
        }
        catch (HttpTimeoutException e)
        {
            return failWithLog("TIMEOUT", "请求超时", start);
        }
        catch (InterruptedException e)
        {
            Thread.currentThread().interrupt();
            return failWithLog("UNKNOWN", describe(e), start);
        }
        catch (Exception e)
        {
            if (isTimeout(e))
            {
                return failWithLog("TIMEOUT", "请求超时", start);
            }
            return failWithLog("UNKNOWN", describe(e), start);
        }
    }

    /**
     * TimeoutException 不在 send 的声明异常内，沿异常链判定，保证异步改造后仍归为 TIMEOUT
     */
    private boolean isTimeout(Throwable e)
    {
        for (Throwable cause = e; cause != null; cause = cause.getCause())
        {
            if (cause instanceof TimeoutException)
            {
                return true;
            }
        }
        return false;
    }

    private DeepSeekResult toResult(HttpResponse<String> response, long costTime)
    {
        int status = response.statusCode();
        String body = response.body();
        if (status < 200 || status >= 300)
        {
            return logAndFail("HTTP_" + status, summarize(body, "HTTP " + status), costTime);
        }
        try
        {
            JSONObject json = JSON.parseObject(body);
            JSONArray choices = json == null ? null : json.getJSONArray("choices");
            JSONObject message = (choices == null || choices.isEmpty()) ? null : choices.getJSONObject(0).getJSONObject("message");
            String content = message == null ? null : message.getString("content");
            if (content == null)
            {
                return logAndFail("PARSE", "响应解析失败", costTime);
            }
            return DeepSeekResult.ok(content, resolveModel(json), token(json, "prompt_tokens"), token(json, "completion_tokens"), costTime);
        }
        catch (Exception e)
        {
            return logAndFail("PARSE", "响应解析失败", costTime);
        }
    }

    private String buildRequestBody(List<DeepSeekMessage> messages)
    {
        JSONObject body = new JSONObject();
        body.put("model", properties.getModel());
        JSONArray array = new JSONArray();
        if (messages != null)
        {
            for (DeepSeekMessage message : messages)
            {
                JSONObject item = new JSONObject();
                item.put("role", message.getRole());
                item.put("content", message.getContent());
                array.add(item);
            }
        }
        body.put("messages", array);
        body.put("stream", false);
        return body.toJSONString();
    }

    private String resolveModel(JSONObject json)
    {
        String model = json.getString("model");
        return (model == null || model.isEmpty()) ? properties.getModel() : model;
    }

    private int token(JSONObject json, String key)
    {
        JSONObject usage = json.getJSONObject("usage");
        if (usage == null)
        {
            return 0;
        }
        Integer value = usage.getInteger(key);
        return value == null ? 0 : value.intValue();
    }

    /**
     * 失败统一出口：日志与错误说明均不得出现密钥
     */
    private DeepSeekResult failWithLog(String errorCode, String errorMessage, long start)
    {
        return logAndFail(errorCode, errorMessage, System.currentTimeMillis() - start);
    }

    private DeepSeekResult logAndFail(String errorCode, String errorMessage, long costTime)
    {
        log.error("DeepSeek 调用失败, errorCode = {}, costTime = {}ms, detail = {}", errorCode, costTime, errorMessage);
        return DeepSeekResult.fail(errorCode, errorMessage, costTime);
    }

    private String summarize(String body, String fallback)
    {
        if (body == null || body.isEmpty())
        {
            return fallback;
        }
        String summary = mask(body);
        return summary.length() > MAX_SUMMARY_LENGTH ? summary.substring(0, MAX_SUMMARY_LENGTH) : summary;
    }

    private String describe(Exception e)
    {
        String message = e.getMessage();
        String summary = (message == null || message.isEmpty()) ? e.getClass().getSimpleName()
                : e.getClass().getSimpleName() + ": " + message;
        return mask(summary);
    }

    /**
     * 拼接日志与错误说明前先剔除密钥，避免凭据外泄
     */
    private String mask(String text)
    {
        String apiKey = properties.getApiKey();
        if (text == null || apiKey == null || apiKey.isEmpty())
        {
            return text;
        }
        return text.replace(apiKey, "******");
    }
}
