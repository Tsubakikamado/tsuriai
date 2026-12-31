"""Compares the concrete sections with concreteproperties 0.8 (pip install concreteproperties). Run: python compare/concrete.py"""
import json, os, subprocess, warnings
import numpy as np
from shapely import Polygon
from sectionproperties.pre.geometry import Geometry
from concreteproperties import Concrete, ConcreteSection, SteelBar, SteelStrand, add_bar
from concreteproperties.prestressed_section import PrestressedSection
import concreteproperties.stress_strain_profile as ssp
warnings.filterwarnings('ignore')
here = os.path.dirname(os.path.abspath(__file__)); js = os.path.join(here, 'concrete.js'); out = []
for q in json.loads(subprocess.run(['node', js], capture_output=True, text=True, check=True).stdout):
    ult = ssp.EurocodeParabolicUltimate(q['fcd'], q['e2'], q['eu'], q['n'], n_points=60)
    conc = Concrete('c', 2.4e-6, ssp.ConcreteLinearNoTension(q['Ec'], q['eu'], q['fcd'] * 10), 'grey', ult, 0)
    ring = [[(z * 1e3, y * 1e3) for z, y in l] for l in q['loops']]; geo = Geometry(Polygon(ring[0], ring[1:]), material=conc); pre = any(b['p'] for b in q['bars'])
    for b in q['bars']:
        steel = SteelStrand('p', 7.85e-6, ssp.StrandHardening(b['fy'], b['E'], 9, b['fy'] * 1.000001), 'b', prestress_stress=b['p']) if b['p'] else SteelBar('s', 7.85e-6, ssp.SteelElasticPlastic(b['fy'], b['E'], 9), 'r')
        geo = add_bar(geo, b['A'] * 1e6, steel, b['z'] * 1e3, b['y'] * 1e3, n=24)
    a = {}
    if pre: r = PrestressedSection(geo).ultimate_bending_capacity(n=0) if True else None
    else: sec = ConcreteSection(geo); r = sec.ultimate_bending_capacity(theta=q['t'], n=-q['N'] * 1e3)
    a.update(M=r.m_x / 1e6, M2=abs(r.m_y) / 1e6 if q['t'] else 0, inside=bool(r.k_u < 1))
    if not pre and q['s']['kind'] not in ('round', 'ring'):
        c = sec.calculate_cracked_properties(theta=0); M = q['M0'] * 3; st = sec.calculate_cracked_stress(c, m=M * 1e6)
        a.update(Ms=M, steel=max(float(np.max(np.atleast_1d(x))) for x in [-np.array(st.lumped_reinforcement_stresses)] ) if False else -min(float(x) for x in st.lumped_reinforcement_stresses), conc=max(float(np.max(x)) for x in st.concrete_stresses))
    out.append(a)
print(subprocess.run(['node', js, 'check'], input=json.dumps(out), capture_output=True, text=True, check=True).stdout, end='')
