import zipfile,random,datetime,io; from PIL import Image
random.seed(1); d=datetime.datetime(2026,1,5,8,0); L=[]; G='Famille d’été'
def add(q,t,sys=False): L.append(f"\u200e[{d:%d.%m.%y}, {d:%H:%M:%S}] {q}: \u200e{t}" if sys else f"[{d:%d.%m.%y}, {d:%H:%M:%S}] {q}: {t}")
add(G,'Les messages et les appels sont chiffrés de bout en bout.',True)
z=zipfile.ZipFile('/tmp/Discussion WhatsApp - Famille d’été.zip','w',zipfile.ZIP_DEFLATED)
for i in range(3000):
    d+=datetime.timedelta(minutes=random.choice([1,3,40,300])); q=['Vianney','Anna Rossi','~\u202fGisele'][i%3]
    if i==2990: add(q,'Bonjour de \u200e< pièce jointe : 00000012-PHOTO-2026.jpg >',True)
    elif i==2991: add(q,'<pièce jointe : 00000013-AUDIO-2026.opus>',True)
    elif i==1500: add(q,'On se retrouve à la crêperie : 19h30\ndeuxième ligne\n12/5/2026, 10:00 - pas un message')
    elif i==2980: add(q,'Regarde https://chatgpt.com/share/abc-123.'); add(q,'https://www.instagram.com/reel/XyZ/?igsh=1'); add(q,'https://open.spotify.com/intl-fr/track/4uLU6hMCjMI75M1A2tKUQC?si=1'); add(q,'(voir http://exemple.ch/a)')
    elif i==2983:
        for n,c in (('A','Hello'),('B','Hello'),('C','Hello')): add(q,c+' \u200e< pièce jointe : 0000002'+n+'-PHOTO.jpg >'); d+=datetime.timedelta(seconds=4)
    elif i==2995: add(q,'<b>pas de html</b> & http://exemple.ch')
    else: add(q,f'message {i} '+'bla '*random.randint(0,20))
b=io.BytesIO(); Image.new('RGB',(800,600),(200,120,60)).save(b,'JPEG'); z.writestr('00000012-PHOTO-2026.jpg',b.getvalue(),zipfile.ZIP_STORED); im=Image.effect_mandelbrot((1600,1200),(-2,-1.2,1,1.2),60).convert('RGB')
for n,w,q in (('A',800,60),('B',1600,92),('C',0,0)):
    b=io.BytesIO(); (im.resize((w,w*3//4)) if w else im.crop((200,150,1400,1050)).resize((1600,1200))).save(b,'JPEG',quality=q or 92); z.writestr(f'0000002{n}-PHOTO.jpg',b.getvalue())
z.write('/tmp/v.opus','00000013-AUDIO-2026.opus'); z.writestr('_chat.txt','\r\n'.join(L)); z.close()
open('/tmp/WhatsApp Chat with Anna.txt','w').write("12/27/26, 8:03\u202fPM - Messages and calls are end-to-end encrypted.\n12/27/26, 8:03\u202fPM - Anna: Hi\n12/27/26, 11:59\u202fPM - Jo V: ok: yes\n12/28/26, 12:01\u202fAM - Anna: IMG-1.jpg (file attached)\n")
open('/tmp/Discussion WhatsApp avec Marc(1).txt','w').write("03/04/2026 à 08:03 - Marc: un\n04/04/2026 à 08:03 - Vianney C: deux\n05/04/2026 à 09:00 - Marc: trois\n")
open('/tmp/facture.txt','w').write('bonjour\nrien'); open('/tmp/faux.zip','wb').write(b'PK\x03\x04'+b'0'*300)
