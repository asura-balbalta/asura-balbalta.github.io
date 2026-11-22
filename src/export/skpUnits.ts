/**
 * SKP 파일이 선언하는 표시·입력 단위(SketchUp 의 Model Info → Units). 좌표 저장 단위(항상 인치)와는 별개다.
 *
 * SketchUp 은 길이·면적·부피 단위를 따로 갖고 길이를 바꿔도 면적·부피가 따라오지 않으므로 셋을 따로 고른다(2026-11-19 확인,
 * docs/design-code-plan.md "SKP 를 열면 길이가 인치로 표시되던 문제"). value 는 SketchUp UnitsOptions 의 정수(SDK options_provider.h 의 표)이고
 * openskp 패치의 create({ units }) 로 넘어가 스캐폴드의 그 자리에 적힌다.
 */

/** 길이 단위. precision 은 그 단위로 볼 때의 소수 자릿수(mm 는 정수, m 는 cm 까지) */
export const SKP_LENGTH_UNITS = [
    { id: "mm", label: "mm", value: 2, precision: 0 },
    { id: "cm", label: "cm", value: 3, precision: 1 },
    { id: "m", label: "m", value: 4, precision: 2 },
] as const

/** 면적 단위(소수 자릿수는 스캐폴드 값 2 그대로) */
export const SKP_AREA_UNITS = [
    { id: "mm2", label: "mm²", value: 2 },
    { id: "cm2", label: "cm²", value: 3 },
    { id: "m2", label: "m²", value: 4 },
] as const

/** 부피 단위(소수 자릿수는 스캐폴드 값 2 그대로) */
export const SKP_VOLUME_UNITS = [
    { id: "mm3", label: "mm³", value: 2 },
    { id: "cm3", label: "cm³", value: 3 },
    { id: "m3", label: "m³", value: 4 },
] as const

/** 고른 단위(목록의 id) */
export type SkpUnits = {
    length: (typeof SKP_LENGTH_UNITS)[number]["id"]
    area: (typeof SKP_AREA_UNITS)[number]["id"]
    volume: (typeof SKP_VOLUME_UNITS)[number]["id"]
}

/** 기본값: 도면 치수는 mm, 면적·부피는 m²·m³ (2026-11-17·11-19 결정 by @nanangqq. openskp 패치의 기본값과 같다) */
export const DEFAULT_SKP_UNITS: SkpUnits = { length: "mm", area: "m2", volume: "m3" }

const pick = <T extends { id: string }>(list: readonly T[], id: unknown, fallback: T["id"]): T["id"] =>
    list.some((u) => u.id === id) ? (id as T["id"]) : fallback

/** 저장된 값(localStorage)이나 바깥에서 온 값을 정리한다. 모르는 단위는 기본값으로 */
export const normalizeSkpUnits = (raw: unknown): SkpUnits => {
    const r = (raw ?? {}) as Partial<Record<keyof SkpUnits, unknown>>
    return {
        length: pick(SKP_LENGTH_UNITS, r.length, DEFAULT_SKP_UNITS.length),
        area: pick(SKP_AREA_UNITS, r.area, DEFAULT_SKP_UNITS.area),
        volume: pick(SKP_VOLUME_UNITS, r.volume, DEFAULT_SKP_UNITS.volume),
    }
}

const find = <T extends { id: string }>(list: readonly T[], id: string): T => list.find((u) => u.id === id) ?? list[0]

/** 버튼·안내에 쓰는 요약("mm · m² · m³") */
export const skpUnitsLabel = (units: SkpUnits) =>
    [find(SKP_LENGTH_UNITS, units.length), find(SKP_AREA_UNITS, units.area), find(SKP_VOLUME_UNITS, units.volume)].map((u) => u.label).join(" · ")

/** openskp create({ units }) 에 넘길 값 */
export const skpUnitOptions = (units: SkpUnits) => {
    const length = find(SKP_LENGTH_UNITS, units.length)
    return {
        lengthUnit: length.value,
        lengthPrecision: length.precision,
        areaUnit: find(SKP_AREA_UNITS, units.area).value,
        volumeUnit: find(SKP_VOLUME_UNITS, units.volume).value,
    }
}
