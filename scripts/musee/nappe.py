"""Nappe « Lumière blanche », originale : accords lents, résonance de grande salle, boucle sans couture.  python nappe.py SORTIE.wav (numpy, scipy)"""
import numpy as np, sys
from scipy.signal import fftconvolve, butter, sosfilt
import wave
R=44100; rng=np.random.default_rng(11); D=168; N=D*R
f=lambda m:440*2**((m-69)/12)
# accords ouverts, très proches les uns des autres ; 7 accords de 24 s qui se chevauchent
A=[(38,57,62,66,69,76),(35,54,62,66,69,73),(43,55,59,66,69,74),(40,55,62,66,71,74),(33,57,61,64,69,76),(42,57,61,64,69,73),(43,57,59,62,66,74)]
out=np.zeros((2,N))
def poser(s,t0,pan,g):
    i=(int(t0*R)+np.arange(len(s)))%N
    out[0,i]+=s*g*np.cos(pan*np.pi/2); out[1,i]+=s*g*np.sin(pan*np.pi/2)
for k,a in enumerate(A):
    L=34; t=np.arange(L*R)/R; env=np.sin(np.pi*np.clip(t/L,0,1))**1.6
    for j,m in enumerate(a):
        for d in (-1,1):
            fr=f(m)*2**(d*rng.uniform(2,5)/1200); ph=rng.uniform(0,6.28,8)
            lent=1+.25*np.sin(2*np.pi*rng.uniform(.04,.09)*t+rng.uniform(0,6.28))
            s=sum(np.sin(2*np.pi*fr*h*t+ph[h])*h**-2.3 for h in range(1,6))*env*lent
            poser(s,k*24-5,.5+d*.3*rng.uniform(.4,1),.05*(1.3 if j==0 else .8/(1+.15*j)))
    # quelques notes rares, comme un piano étouffé au loin
    for q in range(3):
        m=a[rng.integers(2,6)]+12*(rng.random()<.4); tt=np.arange(7*R)/R
        s=sum(np.sin(2*np.pi*f(m)*h*(1+.0003*h*h)*tt+rng.uniform(0,6))*h**-1.9*np.exp(-tt*(.55+.45*h)) for h in range(1,7))*np.minimum(1,tt/.012)
        poser(s,k*24+3+q*7.3+rng.uniform(-1.2,1.2),rng.uniform(.25,.75),.085*rng.uniform(.6,1))
# réverbération : bruit décroissant, plus sourd avec le temps (en boucle)
L=int(5.5*R); t=np.arange(L)/R
for c in range(2):
    n=rng.normal(size=L); g=sosfilt(butter(2,2600,fs=R,output='sos'),n); ir=g*np.exp(-t*1.15); ir[:int(.02*R)]*=np.linspace(0,1,int(.02*R)); ir/=np.sqrt((ir**2).sum())
    w=np.fft.irfft(np.fft.rfft(out[c])*np.fft.rfft(ir,N),N); out[c]=.55*out[c]+.6*w
# passe-bas et coupe-grave appliqués en boucle
F=np.fft.rfftfreq(N,1/R); H=1/np.sqrt(1+(F/3200)**4)*(F/35)**2/np.sqrt(1+(F/35)**4)
out=np.fft.irfft(np.fft.rfft(out)*H,N); out/=abs(out).max()/.7
w=wave.open(sys.argv[1],'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(R);w.writeframes((out.T*32767).astype('<i2').tobytes());w.close()
print('raccord',abs(out[:,0]-out[:,-1]).max(),'crête',abs(out).max())
