export type TipoPlaca = '2f' | '3f';
export type Categoria = 'I' | 'II' | 'III' | 'IV' | 'V';

export interface TotemInputs {
  tipo: TipoPlaca;
  D: number;
  H: number;
  P: number;
  Cd_poste: number;
  L: number;
  h_p: number;
  e: number;
  alpha: number;
  Cd_placa: number;
  V0: number;
  S1: number;
  S3: number;
  categoria: Categoria;
}

export interface CatParams {
  b: number;
  Fr: number;
  p: number;
  z_min: number;
}

export interface DirResult {
  theta: number;
  N: number;
  Vx: number;
  Vy: number;
  Mx: number;
  My: number;
  T: 0;
  M_res: number;
}

export interface WindInfo {
  z_cp: number;
  S2_cp: number;
  Vp_cp: number;
  q_cp_Pa: number;
  S2_topo: number;
  Vp_topo: number;
  q_topo_Pa: number;
}

export interface TotemResult {
  directions: DirResult[];
  critical: DirResult;
  wind: WindInfo;
}

export const CAT_PARAMS: Record<Categoria, CatParams> = {
  I:   { b: 1.10, Fr: 1.00, p: 0.060, z_min: 1 },
  II:  { b: 1.00, Fr: 1.00, p: 0.085, z_min: 5 },
  III: { b: 0.94, Fr: 1.00, p: 0.100, z_min: 10 },
  IV:  { b: 0.86, Fr: 1.00, p: 0.120, z_min: 15 },
  V:   { b: 0.74, Fr: 1.00, p: 0.140, z_min: 20 },
};

function s2(z: number, cat: CatParams): number {
  return cat.b * cat.Fr * Math.pow(Math.max(z, cat.z_min) / 10, cat.p);
}

function qKN(z: number, V0: number, S1: number, S3: number, cat: CatParams): number {
  const S2 = s2(z, cat);
  const Vp = V0 * S1 * S2 * S3;
  return 0.613 * Vp * Vp / 1000;
}

const KN_TO_TF = 0.101972;
const TWO_PI_3 = (2 * Math.PI) / 3;
const THETAS_DEG = [0, 45, 90, 135, 180, 225, 270, 315];

export function calcTotem(inp: TotemInputs): TotemResult {
  const { tipo, D, H, P, Cd_poste, L, h_p, e, alpha, Cd_placa, V0, S1, S3, categoria } = inp;
  const cat = CAT_PARAMS[categoria];

  const z_cp = H + h_p / 2;

  const S2_cp = s2(z_cp, cat);
  const Vp_cp = V0 * S1 * S2_cp * S3;
  const q_cp_Pa = 0.613 * Vp_cp * Vp_cp;
  const q_cp = q_cp_Pa / 1000;

  const S2_topo = s2(H, cat);
  const Vp_topo = V0 * S1 * S2_topo * S3;
  const q_topo_Pa = 0.613 * Vp_topo * Vp_topo;

  // Numeric integration — 20 strips
  const dz = H / 20;
  let F_poste = 0;
  let M_poste = 0;
  for (let i = 0; i < 20; i++) {
    const z_i = (i + 0.5) * dz;
    const dF = Cd_poste * qKN(z_i, V0, S1, S3, cat) * D * dz;
    F_poste += dF;
    M_poste += dF * z_i;
  }

  const N_tf = P / 1000;
  const alphaRad = (alpha * Math.PI) / 180;

  const directions: DirResult[] = THETAS_DEG.map(deg => {
    const theta = (deg * Math.PI) / 180;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const absCosT = Math.abs(cosT);
    const absSinT = Math.abs(sinT);

    const Fx_poste = F_poste * absCosT;
    const Fy_poste = F_poste * absSinT;
    const Mx_poste = M_poste * absCosT;
    const My_poste = M_poste * absSinT;

    let Fx_placa = 0;
    let Fy_placa = 0;

    if (tipo === '2f') {
      const Ax = L * h_p * absCosT;
      const Ay = e * h_p * absSinT;
      const Aef = Math.sqrt(Ax * Ax + Ay * Ay);
      Fx_placa = Cd_placa * q_cp * Aef * cosT;
      Fy_placa = Cd_placa * q_cp * Aef * sinT;
    } else {
      const phis = [alphaRad, alphaRad + TWO_PI_3, alphaRad + 2 * TWO_PI_3];
      let fxSum = 0;
      let fySum = 0;
      for (const phi of phis) {
        const cosVal = Math.cos(theta - phi);
        if (cosVal > 0) {
          const F_i = Cd_placa * q_cp * L * h_p * cosVal;
          fxSum += F_i * Math.cos(phi);
          fySum += F_i * Math.sin(phi);
        }
      }
      Fx_placa = fxSum;
      Fy_placa = fySum;
    }

    const Vx_kN = Math.abs(Fx_placa) + Fx_poste;
    const Vy_kN = Math.abs(Fy_placa) + Fy_poste;
    const Mx_kN = Math.abs(Fx_placa) * z_cp + Mx_poste;
    const My_kN = Math.abs(Fy_placa) * z_cp + My_poste;
    const M_res_kN = Math.sqrt(Mx_kN * Mx_kN + My_kN * My_kN);

    return {
      theta: deg,
      N: N_tf,
      Vx: Vx_kN * KN_TO_TF,
      Vy: Vy_kN * KN_TO_TF,
      Mx: Mx_kN * KN_TO_TF,
      My: My_kN * KN_TO_TF,
      T: 0,
      M_res: M_res_kN * KN_TO_TF,
    };
  });

  const critical = directions.reduce(
    (best, d) => (d.M_res > best.M_res ? d : best),
    directions[0],
  );

  return {
    directions,
    critical,
    wind: { z_cp, S2_cp, Vp_cp, q_cp_Pa, S2_topo, Vp_topo, q_topo_Pa },
  };
}
