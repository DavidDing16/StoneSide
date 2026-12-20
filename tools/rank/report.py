from pathlib import Path
import json,statistics as st,math
base=Path.cwd()/'fox'
rows=[];full=[];dates=[]
for r in range(1,10):
    src=json.loads((base/f'{r}-result.json').read_text())
    assert len(src)==500 and all(row for _,row in src)
    dates.extend(d for d,_ in src)
    test=[x[1] for _,x in src[320:]]
    ref=[-row[5][1] for row in test]
    chosen=[-row[1 if r<=7 else 5][1] for row in test]
    pairs=list(zip(ref,chosen));full+=pairs
    rows.append(f'| {r}D | {len(test)} | {st.mean(ref):.4f} | {st.mean(chosen):.4f} |')
diff=[a-b for a,b in full]
summary=f"{len(diff)} / {st.mean(a for a,b in full):.5f} -> {st.mean(b for a,b in full):.5f} / {(st.mean(diff)):0.5f} +- {1.96*st.stdev(diff)/math.sqrt(len(diff)):.5f}"
print(min(dates),max(dates),summary,*rows,sep='\n')
Path('RANKS.md').write_text(f"""# 段位参考如何得出

目标是让选点更接近历史同段玩家。这里没有平台账号胜率、升降段实验或现役段位等价结论。

使用 [野狐历史 SGF 数据](https://github.com/featurecat/go-dataset) 的 1d2 至 9d2 分卷。限定双方同段、19 路、无让子、可重放的普通对局。每档从档案前部最多约四万盘合格棋局中作有种子抽样，在每局第 29 至 150 手范围选一个靠近中盘的非停着，按前 28 手去重。样本日期从 {min(dates)} 到 {max(dates)}。这是历史切片，未按棋手分组，也无法排除与上游模型训练数据重合。

每档 500 个局面。前 224 个用于探索系数，随后 96 个检查方向。按前 320 个局面确定方案后，另取剩余 180 个局面独立复核，共 1620 个。调整前采用 KataGo v1.19.0 的 Human SL rank_Nd。调整后在 1D 至 7D 对每个合法落点使用 `humanPolicy × max(policy, 0.000001)^(-0.08)`，归一化后抽样。8D 和 9D 探索阶段缺乏稳定收益，保留原始分布。形势模型是 g170b10。小棋盘、级位和全力搜索不参与调整。

## 最后一批样本

指标为真实下一手的平均负对数概率，单位 nat，越低表示分布越贴近样本。计算时截断到至少 1e-8，排除停着，KataGo 取 1 visit 的原始策略，未叠加个性棋风。下表每行均使用该档自身样本，横向比较同一行的两种方案即可。

| 档位 | 数量 | 原始 | 调整后 |
| --- | ---: | ---: | ---: |
"""+'\n'.join(rows)+f"""

合并后从 {st.mean(a for a,b in full):.5f} 变为 {st.mean(b for a,b in full):.5f}。局面级配对平均改善 {st.mean(diff):.5f}，按独立局面粗估的 95% 区间半宽为 {1.96*st.stdev(diff)/math.sqrt(len(diff)):.5f}。不同段位变化不一，尤其高段不能据此推断强弱。自选模型、实战的停着判断、个性偏好会改变最终选择。参见 [Human SL 指南](https://github.com/lightvector/KataGo/blob/v1.19.0/docs/Analysis_Engine.md#human-sl-analysis-guide)。

## 复核

另建工作目录，在其中的 fox 子目录放入各段原始 7z 分卷，安装 7-Zip 并使 7z 可用。运行 tools/rank/sample.py 1 2 3 4 5 6 7 8 9，再运行 tools/rank/measure.py 并传入已构建桌面游戏的 engine 目录，最后运行 tools/rank/report.py。测量需 NumPy。使用默认内置模型和空的 ONEMOVE_HOME。引擎随机对称会带来小幅波动。公开包只含方法与汇总，未分发原谱、单局数据或用户标识。
""",encoding='utf8')
