import { Button, ProgressBar, Select } from "@fluentui/react-components"
import { ChevronDownRegular, ChevronUpRegular } from "@fluentui/react-icons"
import React, { useState } from "react"

import type { ExportKind } from "../export/download"
import { EXPORT_KINDS } from "../export/runExport"
import { SKP_AREA_UNITS, SKP_LENGTH_UNITS, SKP_VOLUME_UNITS, SkpUnits, skpUnitsLabel } from "../export/skpUnits"
import { LAYER_DEFS, LayerId } from "../layers"

/** SKP 단위 선택 줄의 세 항목(이름 · SkpUnits 의 키 · 고를 수 있는 단위) */
const SKP_UNIT_FIELDS = [
    { key: "length", label: "길이", units: SKP_LENGTH_UNITS },
    { key: "area", label: "면적", units: SKP_AREA_UNITS },
    { key: "volume", label: "부피", units: SKP_VOLUME_UNITS },
] as const

/**
 * 내려받기 패널의 내용. 형식마다 한 행(이름·설명·"내려받기" 버튼). 만드는 중인 형식은 그 행에 진행 막대와 퍼센트가 보이고
 * 다른 행의 버튼은 비활성이다. 실제 파일 생성은 app 이 runExport 로 한다.
 *
 * SKP 행에는 파일이 선언하는 표시 단위("mm · m² · m³")가 적힌 버튼이 하나 더 있고, 누르면 행 아래에 길이·면적·부피 선택 줄이 펼쳐진다
 * (SketchUp 은 셋을 따로 갖는다. src/export/skpUnits.ts).
 *
 * @param props.exporting 만드는 중인 형식과 진행률(없으면 null)
 * @param props.onExport 형식의 "내려받기" 를 눌렀을 때
 * @param props.included 지금 "내보내기" 에 체크돼 파일에 담길 레이어(꼬리말 표시용)
 * @param props.skpUnits SKP 표시 단위(지금 고른 값)
 * @param props.onSkpUnits SKP 표시 단위를 바꿨을 때
 * @param props.onAttribution 꼬리말의 "데이터 출처" 를 눌렀을 때(출처 창 열기). 파일 메타데이터에 같은 출처가 들어간다
 */
export const ExportPanel = ({
    exporting,
    onExport,
    included,
    skpUnits,
    onSkpUnits,
    onAttribution,
}: {
    exporting: { kind: ExportKind; ratio?: number } | null
    onExport: (kind: ExportKind) => void
    included: LayerId[]
    skpUnits: SkpUnits
    onSkpUnits: (units: SkpUnits) => void
    onAttribution?: () => void
}) => {
    /** SKP 단위 선택 줄을 펼쳤는지 */
    const [unitsOpen, setUnitsOpen] = useState(false)
    return (
        <>
            {EXPORT_KINDS.map(({ kind, label, description }) => {
                const busy = exporting?.kind === kind
                return (
                    <React.Fragment key={kind}>
                        <div className="ui-row ui-export-row">
                            <div className="ui-export-name">
                                <span>{label}</span>
                                <span className="ui-export-desc">{description}</span>
                            </div>
                            <div className="ui-export-actions">
                                {kind === "skp" && (
                                    <Button
                                        size="small"
                                        appearance="subtle"
                                        icon={unitsOpen ? <ChevronUpRegular /> : <ChevronDownRegular />}
                                        iconPosition="after"
                                        disabled={exporting !== null}
                                        aria-expanded={unitsOpen}
                                        aria-controls="ui-export-skp-units"
                                        aria-label={`SKP 단위 수정 (지금 ${skpUnitsLabel(skpUnits)})`}
                                        title="SketchUp 에서 보이는 단위 수정"
                                        onClick={() => setUnitsOpen((open) => !open)}
                                    >
                                        {skpUnitsLabel(skpUnits)}
                                    </Button>
                                )}
                                {busy ? (
                                    <div className="ui-export-progress">
                                        <ProgressBar value={exporting.ratio} max={1} thickness="medium" aria-label={`${label} 만드는 중`} />
                                        <span className="ui-export-percent">
                                            {exporting.ratio === undefined ? "" : `${Math.floor(exporting.ratio * 100)}%`}
                                        </span>
                                    </div>
                                ) : (
                                    <Button size="small" disabled={exporting !== null} onClick={() => onExport(kind)}>
                                        내려받기
                                    </Button>
                                )}
                            </div>
                        </div>
                        {kind === "skp" && unitsOpen && (
                            <div id="ui-export-skp-units" className="ui-export-units" role="group" aria-label="SKP 단위">
                                {SKP_UNIT_FIELDS.map((field) => (
                                    <label key={field.key} className="ui-export-unit">
                                        <span>{field.label}</span>
                                        <Select
                                            size="small"
                                            disabled={exporting !== null}
                                            value={skpUnits[field.key]}
                                            onChange={(_, data) => onSkpUnits({ ...skpUnits, [field.key]: data.value } as SkpUnits)}
                                        >
                                            {field.units.map((u) => (
                                                <option key={u.id} value={u.id}>
                                                    {u.label}
                                                </option>
                                            ))}
                                        </Select>
                                    </label>
                                ))}
                            </div>
                        )}
                    </React.Fragment>
                )
            })}
            <div className="ui-panel-footer">
                {included.length > 0
                    ? `담는 레이어: ${LAYER_DEFS.filter((d) => included.includes(d.id))
                          .map((d) => d.label)
                          .join(" · ")}. 레이어 패널의 "내보내기" 체크를 따릅니다.`
                    : '담을 레이어가 없습니다. 레이어 패널에서 "내보내기" 를 하나 이상 체크하세요.'}
                <div className="ui-panel-footer-line">
                    파일에는 공공데이터 출처 표시가 담깁니다.{" "}
                    <button type="button" className="ui-link" onClick={onAttribution}>
                        원본 데이터 출처
                    </button>
                </div>
            </div>
        </>
    )
}
