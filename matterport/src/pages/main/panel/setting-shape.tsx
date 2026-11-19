import React, { useContext, useEffect, useState } from "react";
import { Box, Text } from "grommet";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrashAlt } from "@fortawesome/free-solid-svg-icons";
import { MpSdk } from "bundle/sdk";

import PanelHeader from "src/components/panel/PanelHeader";

import InputRangePane from "src/components/InputRangePane";
import { SHAPE } from "types/shape";
import { ShapeComponent } from "src/components/matterport/sdk-components/ShapeComponent";
import { ChairComponent } from "src/components/matterport/sdk-components/ChairComponent";
import { ArtImageComponent } from "src/components/matterport/sdk-components/ArtImageComponent";

import ColorPane from "./color-pane";
import CheckboxPane from "./checkbox-pane";
import ResetButton from "./ResetButton";
import { AppContext } from "src/AppContext";
import TableChairModel from "./chair-model";
import { MediaPanel, MediaPanelHeader } from "./MediaPanel";
import "./media-properties.css";

type Props = {
  node: MpSdk.Scene.INode | null;
  type: SHAPE;
  onClose: VoidFunction;
};

type MediaInputs = Pick<ArtImageComponent["inputs"], "width" | "height" | "rotation">;

function displayMeasure(value: number, decimals: number) {
  const rounded = Number(value.toFixed(decimals));
  return String(rounded === 0 && value !== 0 ? Number(value.toPrecision(2)) : rounded);
}

function MediaProperties({ inputs, kind, onRemove }: {
  inputs: MediaInputs;
  kind: "Image" | "Video";
  onRemove: VoidFunction;
}) {
  const [fields, setFields] = useState(() => ({
    width: displayMeasure(inputs.width, 2),
    height: displayMeasure(inputs.height, 2),
    rotation: displayMeasure(inputs.rotation, 1),
  }));

  const updateField = (field: keyof MediaInputs, input: HTMLInputElement) => {
    const { value, valueAsNumber } = input;
    setFields(previous => ({ ...previous, [field]: value }));
    if (Number.isFinite(valueAsNumber) && (field === "rotation" || valueAsNumber > 0)) {
      inputs[field] = valueAsNumber;
    }
  };

  const numberField = (field: keyof MediaInputs, label: string) => {
    const angle = field === "rotation";
    return (
      <label className={angle ? "media-property media-property-angle" : "media-property"}>
        <span>{label}</span>
        <span className="media-property-value">
          <input
            type="number"
            aria-label={label + (angle ? " in degrees" : " in meters")}
            step={angle ? "0.1" : "0.01"}
            min={angle ? undefined : 0}
            value={fields[field]}
            onChange={event => updateField(field, event.currentTarget)}
            onBlur={() => setFields(previous => ({
              ...previous, [field]: displayMeasure(inputs[field], angle ? 1 : 2),
            }))}
          />
          <span aria-hidden="true">{angle ? "°" : "m"}</span>
        </span>
      </label>
    );
  };

  const angle = inputs.rotation;
  const sliderAngle = angle >= 0 && angle <= 360 ? angle : ((angle % 360) + 360) % 360;
  return (
    <div className="media-panel-body media-properties">
      <div className="media-property-dimensions">
        {numberField("width", "Width")}
        {numberField("height", "Height")}
      </div>
      <div className="media-property-rotation">
        {numberField("rotation", "Rotation")}
        <input
          className="media-property-slider"
          type="range" aria-label="Adjust rotation" min="0" max="360" step="0.1"
          value={sliderAngle} aria-valuetext={displayMeasure(sliderAngle, 1) + " degrees"}
          onChange={event => updateField("rotation", event.currentTarget)}
        />
      </div>
      <div className="media-property-actions">
        <button className="media-property-remove" type="button" onClick={onRemove}>
          <FontAwesomeIcon icon={faTrashAlt as any} aria-hidden="true" />
          Remove {kind.toLowerCase()}
        </button>
      </div>
    </div>
  );
}

const SettingShape = ({ node, type, onClose }: Props) => {
  const { scene } = useContext(AppContext);

  const measKoeff = 39.37;
  const [isChangeAll, setIsChangeAll] = useState(false);
  const [isHideTableNumber, setIsHideTableNumber] = useState(false);
  const [height, setHeight] = useState<number>(0);
  const [baseElevation, setBaseElevation] = useState<number>(0);
  const [color, setColor] = useState<string>("#ffffff");
  const [chairColor, setChairColor] = useState<string>("#ffffff");

  useEffect(() => {
    if (node) {
      const componentIterator = node.componentIterator();
      for (const component of componentIterator) {
        if (type === SHAPE.TABLE) {
          if (component.componentType === "mp.shape") {
            const inputs = (component as ShapeComponent).inputs;
            setBaseElevation(inputs.baseElevation / measKoeff);
            setHeight(inputs.size.y * inputs.scaleY / measKoeff);
          }
        }

        if (type === SHAPE.CHAIR) {
          if (component.componentType === "mp.chair") {
            setBaseElevation(
              (component as ChairComponent).inputs.baseElevation / measKoeff
            );
          }
        }
      }
    }
  }, [node]);

  const setShapeHeight = (v: number) => {
    if (node) {
      const componentIterator = node.componentIterator();
      for (const component of componentIterator) {
        if (component.componentType === "mp.shape") {
          const inputs = (component as ShapeComponent).inputs;
          (component as ShapeComponent).inputs.size = {
            ...inputs.size,
            y: v / inputs.scaleY * measKoeff
          };
        }
      }

      setHeight(v);
    }
  };

  const setShapeBaseElevation = (v: number) => {
    if (node) {
      const componentIterator = node.componentIterator();
      for (const component of componentIterator) {
        if (component.componentType === "mp.shape") {
          (component as ShapeComponent).inputs.baseElevation = v * measKoeff;
        }
      }

      setBaseElevation(v);
    }
  };

  const setShapeColor = (v: string, selectedType: "shape" | "chair") => {
    if (node) {
      if (isChangeAll) {
        const nodes = scene.getObjects();
        const selectedName = node.name;

        nodes
          .filter((node) => node.name === selectedName)
          .forEach((node) => {
            const componentIterator = node.componentIterator();
            for (const component of componentIterator) {
              if (selectedType === "shape") {
                if (component.componentType === "mp.shape") {
                  (component as ChairComponent).inputs.color = v;
                }
              } else if (selectedType === "chair") {
                if (component.componentType === "mp.chair") {
                  (component as ChairComponent).inputs.color = v;
                }
              }
            }
          });

        if (selectedType === "shape") {
          setColor(v);
        } else if (selectedType === "chair") {
          setChairColor(v);
        }
      } else {
        const componentIterator = node.componentIterator();
        for (const component of componentIterator) {
          if (selectedType === "shape") {
            if (component.componentType === "mp.shape") {
              (component as ChairComponent).inputs.color = v;
            }
          } else if (selectedType === "chair") {
            if (component.componentType === "mp.chair") {
              (component as ChairComponent).inputs.color = v;
            }
          }
        }

        if (selectedType === "shape") {
          setColor(v);
        } else if (selectedType === "chair") {
          setChairColor(v);
        }
      }
    }
  };

  const setChairModel = (model: any) => {
    if (node) {
      if (isChangeAll) {
        const nodes = scene.getObjects();
        const selectedName = node.name;

        nodes
          .filter((node) => node.name === selectedName)
          .forEach((node) => {
            const componentIterator = node.componentIterator();
            for (const component of componentIterator) {
              if (component.componentType === "mp.chair") {
                (component as ChairComponent).inputs.model = model;
              }
            }
          });
      } else {
        const componentIterator = node.componentIterator();
        for (const component of componentIterator) {
          if (component.componentType === "mp.chair") {
            (component as ChairComponent).inputs.model = model;
          }
        }
      }
    }
  }

  if (type === SHAPE.ART || type === SHAPE.VIDEO) {
    const kind = type === SHAPE.ART ? "Image" : "Video";
    const mediaType = type === SHAPE.ART ? "mp.artImage" : "mp.artVideo";
    const component = node && Array.from(node.componentIterator()).find(item => item.componentType === mediaType);
    return (
      <MediaPanel>
        <MediaPanelHeader title={kind + " properties"} onClose={onClose} />
        {node && component && (
          <MediaProperties
            key={node.id + mediaType}
            inputs={(component as ArtImageComponent).inputs}
            kind={kind}
            onRemove={() => { scene.removeObject(node); onClose(); }}
          />
        )}
      </MediaPanel>
    );
  }

  const renderContent = () => {
    switch (type) {
      case SHAPE.TABLE:
      case SHAPE.CHAIR:
        return (
          <>
            <CheckboxPane
              label="Change settings for all same models?"
              border="bottom"
              checked={isChangeAll}
              onChange={setIsChangeAll}
            />

            <InputRangePane
              title="Base Elevation(m)"
              val={baseElevation}
              setVal={setShapeBaseElevation}
              maxVal={15}
            />

            <InputRangePane
              title="3D Height(m)"
              val={height}
              setVal={setShapeHeight}
              maxVal={15}
              minVal={0.1}
            />

            <ResetButton />

            <ColorPane
              title="Table Color"
              color={color}
              setShapeColor={(color) => setShapeColor(color, "shape")}
              align={{ left: "right" }}
            />

            <ColorPane
              title="Chair Color"
              color={chairColor}
              setShapeColor={(color) => setShapeColor(color, "chair")}
              align={{ left: "right", top: "top" }}
            />

            <TableChairModel setChairModel={setChairModel} />

            <CheckboxPane
              label="Hide Table Numbers"
              border="horizontal"
              checked={isHideTableNumber}
              onChange={setIsHideTableNumber}
            />
          </>
        );
    }
  };

  return (
    <Box fill>
      <PanelHeader onClose={onClose}>
        <Text
          weight={500}
          style={{
            textTransform: "uppercase",
            color: "#25302e",
            fontSize: "15px",
            fontWeight: 600,
          }}
        >
          {/* {type} Control */}
          Property
        </Text>
      </PanelHeader>
      <Box flex overflow="auto">
        {renderContent()}
      </Box>
    </Box>
  );
};
export default SettingShape;
