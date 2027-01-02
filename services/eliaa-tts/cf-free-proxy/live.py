import os,json,time,base64,http.client,subprocess,shutil
from contextlib import closing
edge='wathiqa-eliaa-edge-cache.dbyan5919.workers.dev'
rail='wathiqa-production.up.railway.app'
result={}
def rev(host):
    return http.client.HTTPSConnection(host,timeout=100)
def get(host):
    with closing(rev(host)) as c:
        c.request('GET','/health',headers={'User-Agent':'Mozilla/5.0 (Wathiqa acceptance)'})
        r=c.getresponse()
        result['health']=r.status
        assert r.status==200
        return json.load(r)
def post(c,text,auth=True):
    headers={'Origin':'https://ldsh-dksdl.github.io','Content-Type':'application/json','User-Agent':'Mozilla/5.0 (Wathiqa acceptance)'}
    if auth:headers['Authorization']='Bearer '+os.environ['PROBE_KEY']
    c.request('POST','/speech',json.dumps({'text':text},ensure_ascii=False).encode(),headers)
    return c.getresponse()
def once(host,text,auth):
    with closing(rev(host)) as c:return post(c,text,auth).status
def check():
    for _ in range(12):
        h=get(rail)
        if 'busy' in h:break
        time.sleep(8)
    result.update(limit=h.get('container_limit_mb'),initial=h['container_peak_mb'])
    assert h.get('edge_required') and 'busy' in h
    result['direct']=once(rail,'',False)
    assert result['direct']==403
    before=get(edge)
    assert not before['enabled']
    result['start']=before['calls']
    result['closed']=once(edge,'',False)
    assert result['closed']==403
    phrase='يقرأ الرفيق النص كاملًا. نراقب الذاكرة عند الانتقال بين الفقرات. '*8
    for cancel in (False,True):
        frames=[]
        start=time.monotonic()
        with closing(rev(edge)) as c:
            r=post(c,phrase)
            result['http']=r.status
            assert r.status==200
            assert r.getheader('Access-Control-Allow-Origin')=='https://ldsh-dksdl.github.io'
            meta=json.loads(r.readline())
            total=meta['total']
            assert meta['type']=='meta' and total>=2
            if not cancel:
                result['busy']=once(edge,'اختبار',True)
                assert result['busy']==503
            for line in r:
                d=json.loads(line)
                if d['type']=='done':
                    assert total==len(frames)==d['total']
                    result.update(n=total,dur=round(d['total_audio_s'],2))
                    break
                assert d['type']=='chunk' and d['index']==len(frames) and d['total']==total
                buf=base64.b64decode(d['audio_b64'],validate=True)
                assert len(buf)==d['bytes'] and len(buf)>100
                frames.append(buf)
                if cancel:
                    r.close()
                    result['abort']=len(frames)
                    break
                if len(frames)==1:result['first']=round(time.monotonic()-start,2)
            else:raise ValueError('incomplete')
        if not cancel:
            if not shutil.which('ffmpeg'):
                import imageio_ffmpeg
                os.environ['PATH']=os.path.dirname(imageio_ffmpeg.get_ffmpeg_exe())+':'+os.environ['PATH']
            if frames:
                subprocess.run([shutil.which('ffmpeg') or imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error','-i','pipe:0','-f','null','-'],input=b''.join(frames),check=True)
                result['decode']=1
            h=get(rail)
            result.update(peak=h['container_peak_mb'],current=h['container_mb'],anon=h['anon_mb'])
            assert h['container_peak_mb']<(h.get('container_limit_mb') or 512)
    for n in range(10):
        time.sleep(2)
        if not get(rail)['busy']:
            result['release_s']=2*(n+1)
            break
    result['final']=get(rail)['container_peak_mb']
    result['delta']=get(edge)['calls']-before['calls']
    assert result.get('release_s') and result['delta']==3 and result['final'] < h['container_limit_mb']*.95
try:check()
finally:
    value=' '.join(f'{k}={v}' for k,v in result.items())
    print(value)
    with open(os.environ['GITHUB_OUTPUT'],'a') as f:print('state='+value,file=f)
