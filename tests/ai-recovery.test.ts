import {afterEach, expect, it, vi} from "vitest";
import {askAi, missedBy, type AiPoint} from "../lib/ai";
import {forget, reviewWithAi} from "../lib/aiServer";
import {viewBoard, newBoard} from "../lib/board";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  forget();
});

it("waits for a short server cooldown and reuses only the masked text", async () => {
  vi.useFakeTimers();
  const send = vi.fn().mockResolvedValueOnce(new Response(null, {status:429, headers:{"Retry-After":"2"}}))
    .mockResolvedValueOnce(Response.json({points:[]}));
  vi.stubGlobal("fetch",send);
  const request = askAi("Please call +91 90000 00000", "branding", new AbortController().signal);
  await vi.advanceTimersByTimeAsync(1999);
  expect(send).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(await request).toEqual([]);
  expect(send).toHaveBeenCalledTimes(2);
  for (const [,init] of send.mock.calls) {
    expect(JSON.parse(init.body)).toEqual({consent:true,projectType:"branding",message:"Please call [phone]"});
  }
});

it("cancels a queued retry on a new brief", async () => {
  vi.useFakeTimers();
  const controller = new AbortController();
  const send = vi.fn().mockRejectedValue(new TypeError("offline"));
  vi.stubGlobal("fetch",send);
  const request = askAi("Need a shop.", "website", controller.signal);
  await vi.advanceTimersByTimeAsync(50);
  controller.abort();
  await vi.advanceTimersByTimeAsync(2000);
  expect(await request).toBeNull();
  expect(send).toHaveBeenCalledTimes(1);
});

it("does not retry refused requests", async () => {
  const send = vi.fn().mockResolvedValue(new Response(null, {status:403}));
  vi.stubGlobal("fetch",send);
  expect(await askAi("Need a shop.", "website", new AbortController().signal)).toBeNull();
  expect(send).toHaveBeenCalledTimes(1);
});

it("reports the earliest model recovery and does not call a cooling model", async () => {
  vi.spyOn(console,"warn").mockImplementation(()=>{});
  vi.useFakeTimers();
  const send = vi.fn()
    .mockResolvedValueOnce(new Response(null,{status:429,headers:{"Retry-After":"40"}}))
    .mockResolvedValueOnce(new Response(null,{status:429,headers:{"Retry-After":"12"}}));
  const request = () => reviewWithAi({consent:true,message:"Need a shop."},"client","test",send);
  expect(await request()).toMatchObject({status:429,retryAfter:12});
  await vi.advanceTimersByTimeAsync(4000);
  expect(await request()).toMatchObject({status:429,retryAfter:8});
  expect(send).toHaveBeenCalledTimes(2);
});

it("avoids a second generic scope question for an empty brief",()=>{
  const quote = "Need a website.";
  const point: AiPoint = {quote,clear:false,topic:"scope",why:"Too broad",question:"Could you provide more details about your website?"};
  expect(missedBy([point],viewBoard(newBoard(quote)))).toEqual([]);
});

it("retries malformed success data without accepting unsupported claims", async () => {
  vi.useFakeTimers();
  const send = vi.fn().mockResolvedValueOnce(Response.json({points:[{}]}))
    .mockResolvedValueOnce(Response.json({points:[]}));
  vi.stubGlobal("fetch", send);
  const result = askAi("Need a shop.", "website", new AbortController().signal);
  await vi.advanceTimersByTimeAsync(750);
  expect(await result).toEqual([]);
  expect(send).toHaveBeenCalledTimes(2);
});
